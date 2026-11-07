begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(16);
insert into auth.users(id,email,raw_user_meta_data) values
('20000000-0000-4000-8000-000000000001','student-a@example.test','{"full_name":"Student A"}'),
('20000000-0000-4000-8000-000000000002','student-b@example.test','{"full_name":"Student B"}'),
('20000000-0000-4000-8000-000000000003','institution@example.test','{"full_name":"Institution Tester"}');
select is((select count(*)::int from public.profiles where id::text like '20000000-%'),3,'Auth trigger creates linked profiles');
select is((select count(*)::int from pg_tables where schemaname='public' and rowsecurity and tablename in
('profiles','student_profiles','universities','departments','academic_programmes','student_interests','student_skills','learning_courses','course_modules','course_lessons','course_enrollments','student_projects','portfolio_items','ai_conversations','ai_messages')),15,'Every MVP entity has RLS');
insert into public.learning_courses(id,slug,title,is_published) values
('30000000-0000-4000-8000-000000000001','policy-test-published','Published test course',true),
('30000000-0000-4000-8000-000000000002','policy-test-draft','Draft test course',false);
insert into public.course_enrollments(student_id,course_id) values
('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001'),
('20000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000001');
insert into public.ai_conversations(id,student_id,agent,title) values
('40000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','edututor','A private conversation'),
('40000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','mentor','B private consultation');
insert into public.ai_messages(conversation_id,sequence,role,content) values
('40000000-0000-4000-8000-000000000002',1,'user','Private test fixture');
insert into public.portfolio_items(student_id,title,description,visibility) values
('20000000-0000-4000-8000-000000000001','Public project','Public portfolio test item','public'),
('20000000-0000-4000-8000-000000000002','Private project','Private portfolio test item','private');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000001","role":"authenticated","app_metadata":{"role":"student"}}',true);
select is((select count(*)::int from public.profiles),1,'Students read only their private identity profile');
select is((select count(*)::int from public.profiles where id='20000000-0000-4000-8000-000000000002'),0,'Cross-student identity access is denied');
select is((select count(*)::int from public.student_profiles),1,'Academic profile belongs only to its student');
select is((select count(*)::int from public.course_enrollments),1,'Learning enrolments are student scoped');
select is((select count(*)::int from public.ai_conversations),1,'Conversations are student scoped');
select is((select count(*)::int from public.ai_messages where conversation_id='40000000-0000-4000-8000-000000000002'),0,'Other students cannot read private messages');
select throws_ok($$insert into public.ai_messages(conversation_id,sequence,role,content,provider,model) values('40000000-0000-4000-8000-000000000001',1,'assistant','Forged answer','fake','fake')$$,'42501',null,'Students cannot manufacture model answers');
select throws_ok($$select public.append_ai_turn('20000000-0000-4000-8000-000000000001',null,'edututor','Question','Forged answer','fake','fake')$$,'42501',null,'Trusted turn persistence is server only');
select throws_ok($$insert into public.portfolio_items(student_id,title,description) values('20000000-0000-4000-8000-000000000002','Stolen project','Unauthorized insertion attempt')$$,'42501',null,'A student cannot write into another student portfolio');
select is((select count(*)::int from public.portfolio_items where visibility='private'),0,'Other students private portfolios are hidden');
select is((select count(*)::int from public.learning_courses where not is_published),0,'Draft courses are hidden');
set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true);
select is((select count(*)::int from public.portfolio_items where visibility='public'),1,'Explicit public portfolio items are visible');
select is((select count(*)::int from public.portfolio_items where visibility='private'),0,'Anonymous users cannot read private portfolios');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000003","role":"authenticated","app_metadata":{"role":"institutional"}}',true);
select is((select count(*)::int from public.ai_conversations),0,'Institutional accounts gain no private consultation access');
select * from finish();
rollback;
