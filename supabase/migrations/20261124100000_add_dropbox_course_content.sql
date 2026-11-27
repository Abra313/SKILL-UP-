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
  module_id uuid not null references public.dropbox_course_modules (id) on delete cascade,
  lesson_title text not null,
  content_type text not null check (content_type in ('video', 'document', 'resource')),
  dropbox_file_id text not null unique,
  dropbox_path text not null,
  dropbox_path_lower text not null,
  dropbox_file_name text not null,
  dropbox_revision text not null,
  mime_type text not null,
  file_size bigint not null default 0 check (file_size >= 0),
  sort_order integer not null default 0 check (sort_order >= 0),
  is_published boolean not null default false,
  is_available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.dropbox_sync_status (
  singleton boolean primary key default true check (singleton),
  status text not null default 'never_synced'
    check (status in ('never_synced', 'running', 'success', 'error')),
  cursor text,
  last_sync_started_at timestamptz,
  last_sync_completed_at timestamptz,
  last_successful_sync_at timestamptz,
  total_courses_scanned integer not null default 0 check (total_courses_scanned >= 0),
  total_modules_detected integer not null default 0 check (total_modules_detected >= 0),
  total_lessons_detected integer not null default 0 check (total_lessons_detected >= 0),
  created_lessons integer not null default 0 check (created_lessons >= 0),
  updated_lessons integer not null default 0 check (updated_lessons >= 0),
  unavailable_lessons integer not null default 0 check (unavailable_lessons >= 0),
  missing_course_folders jsonb not null default '[]'::jsonb,
  unmatched_folders jsonb not null default '[]'::jsonb,
  errors jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists dropbox_course_modules_course_order_idx
  on public.dropbox_course_modules (course_id, is_available, sort_order, module_title);
create index if not exists dropbox_course_lessons_course_order_idx
  on public.dropbox_course_lessons (course_id, is_available, is_published, sort_order, lesson_title);
create index if not exists dropbox_course_lessons_module_order_idx
  on public.dropbox_course_lessons (module_id, is_available, sort_order, lesson_title);

create or replace function public.can_access_dropbox_course(p_course_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select public.is_skill_up_admin())
    or (
      exists (
        select 1
        from public.profiles as profile
        where profile.id = (select auth.uid())
          and profile.role in ('learner', 'user')
      )
      and exists (
        select 1
        from public.app_workspaces as workspace
        cross join lateral jsonb_array_elements(
          case
            when jsonb_typeof(workspace.data->'courses') = 'array'
              then workspace.data->'courses'
            else '[]'::jsonb
          end
        ) as courses(course)
        where workspace.workspace_key in ('public', 'admin')
          and courses.course->>'id' = p_course_id
      )
      and (
        exists (
          select 1
          from public.app_workspaces as workspace
          cross join lateral jsonb_array_elements(
            case
              when jsonb_typeof(workspace.data->'courses') = 'array'
                then workspace.data->'courses'
              else '[]'::jsonb
            end
          ) as courses(course)
          where workspace.workspace_key = 'public'
            and courses.course->>'id' = p_course_id
            and courses.course->>'status' = 'Published'
        )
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
        )
      )
    );
$$;

revoke all on function public.can_access_dropbox_course(text) from public, anon;
grant execute on function public.can_access_dropbox_course(text) to authenticated, service_role;

alter table public.dropbox_course_modules enable row level security;
alter table public.dropbox_course_lessons enable row level security;
alter table public.dropbox_sync_status enable row level security;

drop policy if exists "Authorized learners and admins read Dropbox modules"
  on public.dropbox_course_modules;
create policy "Authorized learners and admins read Dropbox modules"
  on public.dropbox_course_modules for select to authenticated
  using (
    (select public.is_skill_up_admin())
    or (
      is_available
      and (select public.can_access_dropbox_course(course_id))
      and exists (
        select 1
        from public.dropbox_course_lessons as lesson
        where lesson.module_id = dropbox_course_modules.id
          and lesson.is_available
          and lesson.is_published
      )
    )
  );

drop policy if exists "Authorized learners and admins read Dropbox lessons"
  on public.dropbox_course_lessons;
create policy "Authorized learners and admins read Dropbox lessons"
  on public.dropbox_course_lessons for select to authenticated
  using (
    (select public.is_skill_up_admin())
    or (
      is_available
      and is_published
      and (select public.can_access_dropbox_course(course_id))
    )
  );

drop policy if exists "Admins publish Dropbox lessons"
  on public.dropbox_course_lessons;
create policy "Admins publish Dropbox lessons"
  on public.dropbox_course_lessons for update to authenticated
  using ((select public.is_skill_up_admin()))
  with check ((select public.is_skill_up_admin()));

drop policy if exists "Admins read Dropbox sync status"
  on public.dropbox_sync_status;
create policy "Admins read Dropbox sync status"
  on public.dropbox_sync_status for select to authenticated
  using ((select public.is_skill_up_admin()));

revoke all on public.dropbox_course_modules, public.dropbox_course_lessons,
  public.dropbox_sync_status from public, anon, authenticated;
revoke all on public.dropbox_sync_status from authenticated;
grant select (
  id, course_id, module_title, sort_order, is_available, created_at, updated_at
) on public.dropbox_course_modules to authenticated;
grant select (
  id, course_id, module_id, lesson_title, content_type, dropbox_file_name,
  mime_type, file_size, sort_order, is_published, is_available, created_at, updated_at
) on public.dropbox_course_lessons to authenticated;
grant update (is_published, updated_at) on public.dropbox_course_lessons to authenticated;
grant all on public.dropbox_course_modules, public.dropbox_course_lessons,
  public.dropbox_sync_status to service_role;
