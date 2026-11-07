begin;
do $$ declare table_name text; begin
 foreach table_name in array array['universities','departments','academic_programmes','profiles','student_profiles',
 'student_interests','student_skills','learning_courses','course_modules','course_lessons','course_enrollments',
 'student_projects','portfolio_items','ai_conversations','ai_messages'] loop
 execute format('alter table public.%I enable row level security',table_name);
 execute format('revoke all on public.%I from anon,authenticated',table_name);
 execute format('grant all on public.%I to service_role',table_name);
 end loop; end $$;
grant usage on schema public to anon,authenticated,service_role;

grant select on public.universities,public.departments,public.academic_programmes to authenticated;
create policy universities_read on public.universities for select to authenticated using(true);
create policy departments_read on public.departments for select to authenticated using(true);
create policy programmes_read on public.academic_programmes for select to authenticated using(true);

grant select on public.profiles,public.student_profiles to authenticated;
grant update(full_name) on public.profiles to authenticated;
grant update(university_id,programme_id,study_level,career_goal,onboarding_completed) on public.student_profiles to authenticated;
create policy profile_read on public.profiles for select to authenticated using(id=(select auth.uid()));
create policy profile_update on public.profiles for update to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));
create policy student_profile_read on public.student_profiles for select to authenticated using(student_id=(select auth.uid()));
create policy student_profile_update on public.student_profiles for update to authenticated using(student_id=(select auth.uid())) with check(student_id=(select auth.uid()));

do $$ declare table_name text; begin
 foreach table_name in array array['student_interests','student_skills','student_projects','portfolio_items'] loop
 execute format('grant select,insert,update,delete on public.%I to authenticated',table_name);
 execute format('create policy owner_access on public.%I for all to authenticated using(student_id=(select auth.uid())) with check(student_id=(select auth.uid()))',table_name);
 end loop; end $$;
grant select on public.portfolio_items to anon;
create policy public_portfolio on public.portfolio_items for select to anon,authenticated using(visibility='public');

grant select on public.learning_courses,public.course_modules,public.course_lessons to authenticated;
create policy published_courses on public.learning_courses for select to authenticated using(is_published);
create policy published_modules on public.course_modules for select to authenticated using(exists(select 1 from public.learning_courses c where c.id=course_id and c.is_published));
create policy published_lessons on public.course_lessons for select to authenticated using(exists(select 1 from public.course_modules m join public.learning_courses c on c.id=m.course_id where m.id=module_id and c.is_published));
grant select,insert on public.course_enrollments to authenticated;
create policy own_enrollments_read on public.course_enrollments for select to authenticated using(student_id=(select auth.uid()));
create policy own_enrollments_insert on public.course_enrollments for insert to authenticated with check(student_id=(select auth.uid()) and exists(select 1 from public.learning_courses c where c.id=course_id and c.is_published));

grant select on public.ai_conversations,public.ai_messages to authenticated;
create policy own_conversations on public.ai_conversations for select to authenticated using(student_id=(select auth.uid()));
create policy own_messages on public.ai_messages for select to authenticated using(exists(select 1 from public.ai_conversations c where c.id=conversation_id and c.student_id=(select auth.uid())));
-- Clients cannot manufacture assistant messages, overwrite model outputs or create trusted conversation rows.
-- Institution roles receive no additional policy or private consultation access.

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('student-materials','student-materials',false,10485760,array['application/pdf','text/plain','text/csv']);
create policy own_materials_read on storage.objects for select to authenticated using(bucket_id='student-materials' and (storage.foldername(name))[1]=(select auth.uid())::text);
-- Upload policies are deliberately closed until backend validation, signature inspection and scanning exist.
commit;
