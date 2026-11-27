create table if not exists public.dropbox_connections (
  singleton boolean primary key default true check (singleton),
  refresh_token text,
  account_id text,
  account_email text,
  root_path text not null default '/Skill up',
  connected_at timestamptz,
  disconnected_at timestamptz,
  last_error text,
  updated_at timestamptz not null default now()
);

create table if not exists public.dropbox_oauth_states (
  state text primary key,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '10 minutes'),
  used_at timestamptz
);

create table if not exists public.dropbox_course_modules (
  id uuid primary key default gen_random_uuid(),
  course_id text not null,
  dropbox_folder_id text not null unique,
  dropbox_path text not null,
  dropbox_path_lower text not null,
  module_title text not null,
  sort_order integer not null default 0 check (sort_order >= 0),
  is_available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.dropbox_course_lessons (
  id uuid primary key default gen_random_uuid(),
  course_id text not null,
  module_id uuid not null references public.dropbox_course_modules(id) on delete cascade,
  lesson_title text not null,
  content_type text not null default 'video' check (content_type in ('video', 'document', 'resource')),
  dropbox_file_id text not null unique,
  dropbox_path text not null,
  dropbox_path_lower text not null,
  dropbox_file_name text not null,
  dropbox_revision text not null default '',
  mime_type text not null,
  file_size bigint not null default 0 check (file_size >= 0),
  duration_seconds numeric,
  sort_order integer not null default 0 check (sort_order >= 0),
  is_published boolean not null default false,
  is_available boolean not null default true,
  sync_status text not null default 'synced' check (sync_status in ('synced', 'missing', 'error')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.dropbox_course_lessons
  add column if not exists duration_seconds numeric,
  add column if not exists sync_status text not null default 'synced';

create table if not exists public.dropbox_sync_status (
  singleton boolean primary key default true check (singleton),
  status text not null default 'never_synced'
    check (status in ('never_synced', 'running', 'success', 'error')),
  cursor text,
  last_sync_started_at timestamptz,
  last_sync_completed_at timestamptz,
  last_successful_sync_at timestamptz,
  total_courses_scanned integer not null default 0,
  total_modules_detected integer not null default 0,
  total_lessons_detected integer not null default 0,
  created_lessons integer not null default 0,
  updated_lessons integer not null default 0,
  unavailable_lessons integer not null default 0,
  missing_course_folders jsonb not null default '[]'::jsonb,
  unmatched_folders jsonb not null default '[]'::jsonb,
  errors jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.dropbox_sync_status(singleton)
values (true)
on conflict (singleton) do nothing;

create table if not exists public.dropbox_lesson_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text not null,
  lesson_id uuid not null references public.dropbox_course_lessons(id) on delete cascade,
  last_position_seconds numeric not null default 0 check (last_position_seconds >= 0),
  total_duration_seconds numeric not null default 0 check (total_duration_seconds >= 0),
  completion_percentage numeric not null default 0 check (completion_percentage between 0 and 100),
  is_completed boolean not null default false,
  last_watched_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create index if not exists dropbox_lesson_progress_course_idx
  on public.dropbox_lesson_progress(user_id, course_id, is_completed);
create index if not exists dropbox_course_lessons_course_idx
  on public.dropbox_course_lessons(course_id, is_available, is_published, sort_order);

alter table public.dropbox_connections enable row level security;
alter table public.dropbox_oauth_states enable row level security;
alter table public.dropbox_course_modules enable row level security;
alter table public.dropbox_course_lessons enable row level security;
alter table public.dropbox_sync_status enable row level security;
alter table public.dropbox_lesson_progress enable row level security;

revoke all on public.dropbox_connections, public.dropbox_oauth_states
  from public, anon, authenticated;
grant all on public.dropbox_connections, public.dropbox_oauth_states to service_role;

create or replace function public.can_access_dropbox_course(p_course_id text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select (select public.is_skill_up_admin())
    or (
      exists (
        select 1 from public.app_workspaces workspace
        cross join lateral jsonb_array_elements(
          case when jsonb_typeof(workspace.data->'courses') = 'array'
            then workspace.data->'courses' else '[]'::jsonb end
        ) course(item)
        where workspace.workspace_key = 'public'
          and course.item->>'id' = p_course_id
          and course.item->>'status' = 'Published'
      )
      or exists (
        select 1 from public.course_access access
        where access.user_id = (select auth.uid())
          and access.course_id = p_course_id
          and access.status = 'active'
      )
      or exists (
        select 1 from public.course_bundle_access bundle
        where bundle.user_id = (select auth.uid())
          and bundle.status = 'active'
      )
    );
$$;

revoke all on function public.can_access_dropbox_course(text) from public, anon;
grant execute on function public.can_access_dropbox_course(text) to authenticated, service_role;

drop policy if exists "Admins and authorized learners read Dropbox modules" on public.dropbox_course_modules;
create policy "Admins and authorized learners read Dropbox modules"
  on public.dropbox_course_modules for select to authenticated
  using (
    (select public.is_skill_up_admin())
    or (is_available and (select public.can_access_dropbox_course(course_id)))
  );

drop policy if exists "Admins and authorized learners read Dropbox lessons" on public.dropbox_course_lessons;
create policy "Admins and authorized learners read Dropbox lessons"
  on public.dropbox_course_lessons for select to authenticated
  using (
    (select public.is_skill_up_admin())
    or (is_available and is_published and (select public.can_access_dropbox_course(course_id)))
  );

drop policy if exists "Admins manage Dropbox lesson publication" on public.dropbox_course_lessons;
create policy "Admins manage Dropbox lesson publication"
  on public.dropbox_course_lessons for update to authenticated
  using ((select public.is_skill_up_admin()))
  with check ((select public.is_skill_up_admin()));

drop policy if exists "Learners read own Dropbox progress" on public.dropbox_lesson_progress;
create policy "Learners read own Dropbox progress"
  on public.dropbox_lesson_progress for select to authenticated
  using (user_id = (select auth.uid()));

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
  where lesson.id = p_lesson_id
    and lesson.is_available
    and lesson.is_published
    and lesson.sync_status = 'synced';
  if not found or not (select public.can_access_dropbox_course(v_course_id)) then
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
  on conflict (user_id, lesson_id) do update set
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

drop policy if exists "Admins read Dropbox sync status" on public.dropbox_sync_status;
create policy "Admins read Dropbox sync status"
  on public.dropbox_sync_status for select to authenticated
  using ((select public.is_skill_up_admin()));

revoke all on public.dropbox_course_modules, public.dropbox_course_lessons,
  public.dropbox_sync_status, public.dropbox_lesson_progress
  from public, anon, authenticated;

grant select (
  id, course_id, module_title, sort_order, is_available, created_at, updated_at
) on public.dropbox_course_modules to authenticated;
grant select (
  id, course_id, module_id, lesson_title, content_type, dropbox_file_name,
  mime_type, file_size, sort_order, is_published, is_available, created_at, updated_at
) on public.dropbox_course_lessons to authenticated;
grant update (lesson_title, is_published, updated_at) on public.dropbox_course_lessons to authenticated;
grant select on public.dropbox_lesson_progress to authenticated;
grant all on public.dropbox_course_modules, public.dropbox_course_lessons,
  public.dropbox_sync_status, public.dropbox_lesson_progress to service_role;
