begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(25);
create temporary table registration_fixture(payload jsonb);
insert into registration_fixture values(jsonb_build_object(
 'first_name','Amina','last_name','Yusuf','middle_name',null,'phone','+2348012345678','country','Nigeria',
 'institution','A valid student-entered university','faculty','Science','department','Environmental Studies',
 'degree','Professional Certificate','academic_level','Year seven','graduation_year',extract(year from current_date)::integer+3,
 'interests',jsonb_build_array('Artificial Intelligence','Robotics','Robotics'),'goals',jsonb_build_array('Build real-world projects','Conduct better research'),
 'skill_level',null,'learning_style',null,'display_name',null,'portfolio_preference','public',
 'terms_accepted',true,'privacy_accepted',true,'marketing_consent',false,'policy_version','pilot-2026-11-v1'));
insert into auth.users(id,email,raw_user_meta_data) values
 ('21000000-0000-4000-8000-000000000001','registration-a@example.test',jsonb_build_object('full_name','Amina Yusuf','registration',(select payload from registration_fixture))),
 ('21000000-0000-4000-8000-000000000002','registration-b@example.test',jsonb_build_object('full_name','Student B','registration',(select payload from registration_fixture)));
select is((select count(*)::int from pg_tables where schemaname='public' and rowsecurity and tablename in
 ('student_registration_profiles','student_development_goals','student_consents')),3,'Every registration relation has RLS');
select is((select count(*)::int from public.student_registration_profiles where student_id::text like '21000000-%'),2,'Signup creates separate private registration profiles');
select is((select institution from public.student_registration_profiles where student_id='21000000-0000-4000-8000-000000000001'),'A valid student-entered university','Custom institutions do not require catalogue membership');
select is((select academic_level from public.student_registration_profiles where student_id='21000000-0000-4000-8000-000000000001'),'Year seven','Custom academic levels are retained');
select is((select marketing_consent from public.student_consents where student_id='21000000-0000-4000-8000-000000000001'),false,'Marketing stays off without opt-in');
select ok(not (select raw_user_meta_data ? 'registration' from auth.users where id='21000000-0000-4000-8000-000000000001'),'One-time registration metadata is removed from Auth');
select is((select count(*)::int from public.student_interests where student_id='21000000-0000-4000-8000-000000000001'),2,'Interests use the existing student relation and deduplicate names');
select is((select count(*)::int from public.student_development_goals where student_id='21000000-0000-4000-8000-000000000001'),2,'Development goals are stored as related rows');
select is((select count(*)::int from public.student_skills where student_id='21000000-0000-4000-8000-000000000001'),0,'Registration does not invent skill records');
select ok((select middle_name is null and skill_level is null and learning_style is null and display_name is null from public.student_registration_profiles where student_id='21000000-0000-4000-8000-000000000001'),'Optional fields are genuinely optional');
select is((select count(*)::int from public.portfolio_items where student_id='21000000-0000-4000-8000-000000000001' and visibility='public'),0,'A public preference does not publish portfolio items');
select throws_ok($$insert into auth.users(id,email,raw_user_meta_data) values('21000000-0000-4000-8000-000000000003','bad-agreement@example.test',jsonb_build_object('registration',jsonb_set((select payload from registration_fixture),'{terms_accepted}','false'::jsonb)))$$,'23514',null,'Direct Auth registration cannot bypass agreements');
select throws_ok($$insert into auth.users(id,email,raw_user_meta_data) values('21000000-0000-4000-8000-000000000004','bad-phone@example.test',jsonb_build_object('registration',jsonb_set((select payload from registration_fixture),'{phone}','"invalid"'::jsonb)))$$,'23514',null,'Database constraints reject invalid contact details');
select throws_ok($$insert into auth.users(id,email,raw_user_meta_data) values('21000000-0000-4000-8000-000000000005','bad-interests@example.test',jsonb_build_object('registration',jsonb_set((select payload from registration_fixture),'{interests}','[1]'::jsonb)))$$,'23514',null,'Malformed development selections roll back signup');
select throws_ok($$insert into auth.users(id,email,raw_app_meta_data,raw_user_meta_data) values('21000000-0000-4000-8000-000000000006','missing-details@example.test','{"provider":"email"}'::jsonb,'{}'::jsonb)$$,'23514',null,'New email-provider signups cannot omit registration details');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"21000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select is((select count(*)::int from public.student_registration_profiles),1,'Students read only their own private registration');
select is((select count(*)::int from public.student_consents),1,'Consent records belong only to their student');
select is((select count(*)::int from public.student_development_goals),2,'Development goals belong only to their student');
select is((select count(*)::int from public.student_registration_profiles where student_id='21000000-0000-4000-8000-000000000002'),0,'Cross-student contact and academic access is denied');
select throws_ok($$update public.student_registration_profiles set student_id='21000000-0000-4000-8000-000000000002'$$,'42501',null,'Students cannot transfer private record ownership');
select throws_ok($$update public.student_consents set policy_version='forged-policy'$$,'42501',null,'Students cannot rewrite accepted policy versions');
select throws_ok($$update public.student_consents set terms_accepted_at=now()$$,'42501',null,'Students cannot rewrite mandatory acceptance timestamps');
select lives_ok($$update public.student_consents set marketing_consent=true where student_id=auth.uid()$$,'A student can update their own optional marketing choice');
select throws_ok($$insert into public.student_development_goals(student_id,name) values('21000000-0000-4000-8000-000000000002','Unauthorized goal')$$,'42501',null,'A student cannot add goals to another account');
set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true);
select throws_ok($$select * from public.student_registration_profiles$$,'42501',null,'Anonymous users cannot read private registration information');
select * from finish();
rollback;
