create or replace function public.can_access_course_material(
  p_course_id text,
  p_object_path text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select public.is_skill_up_admin())
    or exists (
      select 1
      from public.app_workspaces as workspace
      cross join lateral jsonb_array_elements(
        case
          when jsonb_typeof(workspace.data->'courses') = 'array'
            then workspace.data->'courses'
          else '[]'::jsonb
        end
      ) as courses(course)
      cross join lateral jsonb_array_elements(
        case
          when jsonb_typeof(courses.course->'moduleMaterials') = 'array'
            then courses.course->'moduleMaterials'
          else '[]'::jsonb
        end
      ) with ordinality as materials(item, module_number)
      where workspace.workspace_key = 'public'
        and courses.course->>'id' = p_course_id
        and materials.item->>'path' = p_object_path
        and (
          (
            materials.module_number = 1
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

revoke all on function public.can_access_course_material(text, text) from public, anon;
grant execute on function public.can_access_course_material(text, text) to authenticated;

drop policy if exists "Enrolled learners read course videos" on storage.objects;
drop policy if exists "Learners read free previews and unlocked course materials" on storage.objects;
drop policy if exists "Learners read free published course materials" on storage.objects;
create policy "Learners read free published course materials"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'course-videos'
    and (select public.can_access_course_material(split_part(name, '/', 1), name))
  );
