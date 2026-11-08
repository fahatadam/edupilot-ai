begin;

-- Registration uses Auth metadata only as a one-time transport. Credentials stay in Supabase Auth.
create table public.student_registration_profiles (
 student_id uuid primary key references public.profiles(id) on delete cascade,
 first_name text not null check(length(btrim(first_name)) between 1 and 50),
 last_name text not null check(length(btrim(last_name)) between 1 and 50),
 middle_name text check(length(middle_name)<=40),
 phone text not null check(phone ~ '^\+?[0-9 ()-]{7,24}$' and length(regexp_replace(phone,'[^0-9]','','g')) between 7 and 15),
 country text not null check(length(btrim(country)) between 2 and 80),
 institution text not null check(length(btrim(institution)) between 2 and 200),
 faculty text not null check(length(btrim(faculty)) between 2 and 200),
 department text not null check(length(btrim(department)) between 2 and 200),
 degree text not null check(length(btrim(degree)) between 2 and 100),
 academic_level text not null check(length(btrim(academic_level)) between 2 and 100),
 graduation_year smallint not null check(graduation_year between 2000 and 2200),
 skill_level text check(skill_level in ('beginner','intermediate','advanced')),
 learning_style text check(learning_style in ('reading','video','projects','exercises','combination')),
 display_name text check(length(display_name)<=80),
 portfolio_preference text not null default 'later' check(portfolio_preference in ('public','private','later')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
comment on column public.student_registration_profiles.portfolio_preference is
 'Student preference only. Existing portfolio items remain private unless each item is explicitly published.';

create table public.student_development_goals (
 id uuid primary key default gen_random_uuid(),
 student_id uuid not null references public.profiles(id) on delete cascade,
 name text not null check(length(btrim(name)) between 2 and 100),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(student_id,name)
);
create table public.student_consents (
 student_id uuid not null references public.profiles(id) on delete cascade,
 policy_version text not null check(length(policy_version) between 1 and 80),
 terms_accepted_at timestamptz not null default now(),
 privacy_acknowledged_at timestamptz not null default now(),
 marketing_consent boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 primary key(student_id,policy_version)
);

do $$ declare table_name text; begin
 foreach table_name in array array['student_registration_profiles','student_development_goals','student_consents'] loop
 execute format('alter table public.%I enable row level security',table_name);
 execute format('revoke all on public.%I from anon,authenticated',table_name);
 execute format('grant all on public.%I to service_role',table_name);
 execute format('grant select on public.%I to authenticated',table_name);
 execute format('create policy owner_read on public.%I for select to authenticated using(student_id=(select auth.uid()))',table_name);
 execute format('create policy owner_update on public.%I for update to authenticated using(student_id=(select auth.uid())) with check(student_id=(select auth.uid()))',table_name);
 execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()',table_name);
 end loop;
end $$;
grant update(first_name,last_name,middle_name,phone,country,institution,faculty,department,degree,academic_level,
 graduation_year,skill_level,learning_style,display_name,portfolio_preference) on public.student_registration_profiles to authenticated;
grant insert,delete on public.student_development_goals to authenticated;
grant update(name) on public.student_development_goals to authenticated;
create policy owner_insert on public.student_development_goals for insert to authenticated with check(student_id=(select auth.uid()));
create policy owner_delete on public.student_development_goals for delete to authenticated using(student_id=(select auth.uid()));
-- Only optional communications can be changed by students; acceptance records are server-stamped.
grant update(marketing_consent) on public.student_consents to authenticated;

create or replace function public.bootstrap_student() returns trigger
language plpgsql security definer set search_path='' as $$
declare
 student_name text;
 registration jsonb;
 field_name text;
 item jsonb;
 year_value integer;
begin
 student_name=btrim(coalesce(new.raw_user_meta_data->>'full_name','Student'));
 if length(student_name)<2 then student_name='Student'; end if;
 insert into public.profiles(id,full_name) values(new.id,left(student_name,120));
 insert into public.student_profiles(student_id) values(new.id);
 registration=new.raw_user_meta_data->'registration';
 -- Existing records and trusted fixtures remain compatible; new email signups require agreements.
 if registration is null then
  if new.raw_app_meta_data->>'provider'='email' then
   raise exception 'Student registration details required' using errcode='23514';
  end if;
  return new;
 end if;
 if jsonb_typeof(registration) is distinct from 'object' or octet_length(registration::text)>16000 then
  raise exception 'Invalid registration details' using errcode='23514';
 end if;
 if registration->'terms_accepted' is distinct from 'true'::jsonb
    or registration->'privacy_accepted' is distinct from 'true'::jsonb
    or registration->>'policy_version' is distinct from 'pilot-2026-11-v1'
    or jsonb_typeof(registration->'marketing_consent') is distinct from 'boolean' then
  raise exception 'Registration agreements required' using errcode='23514';
 end if;
 foreach field_name in array array['first_name','last_name','phone','country','institution','faculty','department','degree','academic_level','portfolio_preference'] loop
  if jsonb_typeof(registration->field_name) is distinct from 'string' then
   raise exception 'Invalid registration field' using errcode='23514';
  end if;
 end loop;
 foreach field_name in array array['middle_name','skill_level','learning_style','display_name'] loop
  if registration->field_name is not null and jsonb_typeof(registration->field_name) not in ('string','null') then
   raise exception 'Invalid optional registration field' using errcode='23514';
  end if;
 end loop;
 if jsonb_typeof(registration->'graduation_year') is distinct from 'number'
    or (registration->>'graduation_year') !~ '^[0-9]{4}$' then
  raise exception 'Invalid graduation year' using errcode='23514';
 end if;
 year_value=(registration->>'graduation_year')::integer;
 if year_value<extract(year from current_date)::integer or year_value>extract(year from current_date)::integer+20 then
  raise exception 'Invalid graduation year' using errcode='23514';
 end if;
 if length(btrim(concat_ws(' ',registration->>'first_name',nullif(registration->>'middle_name',''),registration->>'last_name')))>120 then
  raise exception 'Invalid student name' using errcode='23514';
 end if;
 insert into public.student_registration_profiles(student_id,first_name,last_name,middle_name,phone,country,institution,
  faculty,department,degree,academic_level,graduation_year,skill_level,learning_style,display_name,portfolio_preference)
 values(new.id,btrim(registration->>'first_name'),btrim(registration->>'last_name'),nullif(btrim(registration->>'middle_name'),''),
  btrim(registration->>'phone'),btrim(registration->>'country'),btrim(registration->>'institution'),btrim(registration->>'faculty'),
  btrim(registration->>'department'),btrim(registration->>'degree'),btrim(registration->>'academic_level'),year_value,
  nullif(registration->>'skill_level',''),nullif(registration->>'learning_style',''),nullif(btrim(registration->>'display_name'),''),registration->>'portfolio_preference');
 foreach field_name in array array['interests','goals'] loop
  if jsonb_typeof(registration->field_name) is distinct from 'array'
     or jsonb_array_length(registration->field_name)>(case when field_name='interests' then 13 else 10 end) then
   raise exception 'Invalid development selections' using errcode='23514';
  end if;
  for item in select value from jsonb_array_elements(registration->field_name) loop
   if jsonb_typeof(item) is distinct from 'string' or length(btrim(item#>>'{}')) not between 2 and 100 then
    raise exception 'Invalid development selection' using errcode='23514';
   end if;
   if field_name='interests' then
    insert into public.student_interests(student_id,name) values(new.id,btrim(item#>>'{}')) on conflict(student_id,name) do nothing;
   else
    insert into public.student_development_goals(student_id,name) values(new.id,btrim(item#>>'{}')) on conflict(student_id,name) do nothing;
   end if;
  end loop;
 end loop;
 insert into public.student_consents(student_id,policy_version,marketing_consent)
 values(new.id,registration->>'policy_version',(registration->>'marketing_consent')::boolean);
 update public.student_profiles set
  study_level=case when registration->>'academic_level' in ('100','200','300','400','500','600') then (registration->>'academic_level')::smallint else null end,
  career_goal=nullif((select string_agg(value,'; ') from jsonb_array_elements_text(registration->'goals')),'')
 where student_id=new.id;
 -- The first verified session reads minimal Auth metadata, with academic/contact/consent records under RLS.
 update auth.users set raw_user_meta_data=raw_user_meta_data-'registration' where id=new.id;
 return new;
end $$;
revoke all on function public.bootstrap_student() from public,anon,authenticated;
commit;
