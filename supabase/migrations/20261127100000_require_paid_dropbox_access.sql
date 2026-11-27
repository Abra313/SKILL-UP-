create or replace function public.can_access_dropbox_course(p_course_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select public.is_skill_up_admin())
    or exists (
      select 1
      from public.course_access as access
      where access.user_id = (select auth.uid())
        and access.course_id = p_course_id
        and access.status = 'active'
    )
    or exists (
      select 1
      from public.course_bundle_access as bundle
      where bundle.user_id = (select auth.uid())
        and bundle.status = 'active'
    );
$$;

revoke all on function public.can_access_dropbox_course(text) from public, anon;
grant execute on function public.can_access_dropbox_course(text) to authenticated, service_role;

create or replace function public.can_list_dropbox_course(p_course_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select public.can_access_dropbox_course(p_course_id))
    or exists (
      select 1
      from public.app_workspaces as workspace
      cross join lateral jsonb_array_elements(
        case
          when jsonb_typeof(workspace.data->'courses') = 'array'
            then workspace.data->'courses'
          else '[]'::jsonb
        end
      ) as courses(item)
      where workspace.workspace_key = 'public'
        and courses.item->>'id' = p_course_id
        and courses.item->>'status' = 'Published'
        and courses.item->>'dropboxManaged' = 'true'
        and exists (
          select 1
          from public.dropbox_course_lessons as lesson
          join public.dropbox_course_modules as module
            on module.id = lesson.module_id
          where lesson.course_id = p_course_id
            and lesson.content_type = 'video'
            and lesson.is_available
            and lesson.is_published
            and lesson.sync_status = 'synced'
            and module.is_available
        )
    );
$$;

revoke all on function public.can_list_dropbox_course(text) from public, anon;
grant execute on function public.can_list_dropbox_course(text) to authenticated, service_role;

create or replace function public.can_access_dropbox_lesson(
  p_course_id text,
  p_lesson_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.dropbox_course_lessons as target
    join public.dropbox_course_modules as target_module
      on target_module.id = target.module_id
    where target.id = p_lesson_id
      and target.course_id = p_course_id
      and target.is_available
      and target.is_published
      and target.sync_status = 'synced'
      and target_module.is_available
      and (
        (select public.can_access_dropbox_course(p_course_id))
        or exists (
          select 1
          from public.app_workspaces as workspace
          cross join lateral jsonb_array_elements(
            case
              when jsonb_typeof(workspace.data->'courses') = 'array'
                then workspace.data->'courses'
              else '[]'::jsonb
            end
          ) as courses(item)
          where workspace.workspace_key = 'public'
            and courses.item->>'id' = p_course_id
            and courses.item->>'status' = 'Published'
            and courses.item->>'dropboxManaged' = 'true'
            and target.content_type = 'video'
            and target.id = (
              select first_video.id
              from public.dropbox_course_lessons as first_video
              join public.dropbox_course_modules as first_module
                on first_module.id = first_video.module_id
              where first_video.course_id = p_course_id
                and first_video.content_type = 'video'
                and first_video.is_available
                and first_video.is_published
                and first_video.sync_status = 'synced'
                and first_module.is_available
              order by
                case when lower(btrim(first_module.module_title))
                  ~ '^introduction([[:space:][:punct:]]|$)' then 0 else 1 end,
                first_module.sort_order,
                lower(first_module.module_title),
                first_module.module_title,
                case when lower(btrim(first_video.lesson_title))
                  ~ '^introduction([[:space:][:punct:]]|$)' then 0 else 1 end,
                first_video.sort_order,
                first_video.lesson_title
              limit 1
            )
        )
      )
  );
$$;

revoke all on function public.can_access_dropbox_lesson(text, uuid) from public, anon;
grant execute on function public.can_access_dropbox_lesson(text, uuid) to authenticated, service_role;

create or replace function public.save_dropbox_lesson_progress(
  p_lesson_id uuid,
  p_position_seconds numeric,
  p_duration_seconds numeric
)
returns table (
  lesson_id uuid,
  course_id text,
  last_position_seconds numeric,
  total_duration_seconds numeric,
  completion_percentage numeric,
  is_completed boolean,
  last_watched_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_course_id text;
  v_position numeric;
  v_percentage numeric;
  v_completed boolean;
begin
  if v_user_id is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;
  if p_lesson_id is null or p_position_seconds is null or p_duration_seconds is null
    or p_position_seconds < 0 or p_duration_seconds < 0 then
    raise exception 'Invalid lesson progress.' using errcode = '22023';
  end if;

  select lesson.course_id into v_course_id
  from public.dropbox_course_lessons as lesson
  join public.dropbox_course_modules as module
    on module.id = lesson.module_id
    and module.is_available
  where lesson.id = p_lesson_id
    and lesson.is_available
    and lesson.is_published
    and lesson.sync_status = 'synced';
  if not found or not (select public.can_access_dropbox_lesson(v_course_id, p_lesson_id)) then
    raise exception 'Lesson is unavailable or course access is denied.' using errcode = '42501';
  end if;

  v_position := case when p_duration_seconds > 0
    then least(p_position_seconds, p_duration_seconds)
    else p_position_seconds end;
  v_percentage := case when p_duration_seconds > 0
    then greatest(0, least(100, round(v_position / p_duration_seconds * 100)))
    else 0 end;
  v_completed := v_percentage >= 90
    or (p_duration_seconds > 0 and p_duration_seconds - v_position <= 15);

  insert into public.dropbox_lesson_progress as existing_progress (
    user_id, course_id, lesson_id, last_position_seconds,
    total_duration_seconds, completion_percentage, is_completed,
    last_watched_at, updated_at
  )
  values (
    v_user_id, v_course_id, p_lesson_id, v_position,
    p_duration_seconds, v_percentage, v_completed, now(), now()
  )
  on conflict on constraint dropbox_lesson_progress_pkey do update set
    course_id = excluded.course_id,
    last_position_seconds = excluded.last_position_seconds,
    total_duration_seconds = excluded.total_duration_seconds,
    completion_percentage = excluded.completion_percentage,
    is_completed = existing_progress.is_completed or excluded.is_completed,
    last_watched_at = excluded.last_watched_at,
    updated_at = excluded.updated_at;

  return query
  select progress.lesson_id, progress.course_id,
    progress.last_position_seconds, progress.total_duration_seconds,
    progress.completion_percentage, progress.is_completed, progress.last_watched_at
  from public.dropbox_lesson_progress as progress
  where progress.user_id = v_user_id and progress.lesson_id = p_lesson_id;
end;
$$;

revoke all on function public.save_dropbox_lesson_progress(uuid, numeric, numeric) from public, anon;
grant execute on function public.save_dropbox_lesson_progress(uuid, numeric, numeric) to authenticated;
