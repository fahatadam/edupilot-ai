-- Development catalogue only. No fake student activity, course completion or AI content.
insert into public.universities(id,name,abbreviation) values
('10000000-0000-4000-8000-000000000001','Federal University Dutse','FUD') on conflict do nothing;
-- Replace these clearly named pilot entries with the institution-approved catalogue before launch.
insert into public.departments(id,university_id,name) values
('10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','Pilot department ? catalogue awaiting approval') on conflict do nothing;
insert into public.academic_programmes(id,department_id,university_id,name) values
('10000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','Pilot programme ? catalogue awaiting approval') on conflict do nothing;
