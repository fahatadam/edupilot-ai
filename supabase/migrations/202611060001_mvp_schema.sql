begin;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create table public.universities (
 id uuid primary key default gen_random_uuid(), name text not null check(length(name) between 2 and 200),
 abbreviation text not null unique, country_code char(2) not null default 'NG',
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.departments (
 id uuid primary key default gen_random_uuid(), university_id uuid not null references public.universities(id) on delete restrict,
 name text not null check(length(name) between 2 and 200),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(university_id,name), unique(id,university_id)
);
create table public.academic_programmes (
 id uuid primary key default gen_random_uuid(), department_id uuid not null,
 university_id uuid not null references public.universities(id) on delete restrict,
 name text not null check(length(name) between 2 and 200),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(department_id,university_id) references public.departments(id,university_id) on delete restrict,
 unique(department_id,name), unique(id,university_id)
);
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 full_name text not null check(length(btrim(full_name)) between 2 and 120),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.student_profiles (
 student_id uuid primary key references public.profiles(id) on delete cascade,
 university_id uuid references public.universities(id) on delete restrict, programme_id uuid,
 study_level smallint check(study_level between 100 and 900), career_goal text check(length(career_goal)<=1000),
 onboarding_completed boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(programme_id,university_id) references public.academic_programmes(id,university_id) on delete restrict,
 check(programme_id is null or university_id is not null),
 check(not onboarding_completed or (university_id is not null and programme_id is not null and study_level is not null))
);
create table public.student_interests (
 id uuid primary key default gen_random_uuid(), student_id uuid not null references public.profiles(id) on delete cascade,
 name text not null check(length(btrim(name)) between 2 and 100),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(student_id,name)
);
create table public.student_skills (
 id uuid primary key default gen_random_uuid(), student_id uuid not null references public.profiles(id) on delete cascade,
 name text not null check(length(btrim(name)) between 2 and 100),
 proficiency text not null default 'learning' check(proficiency in ('learning','comfortable','advanced')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(student_id,name)
);
create table public.learning_courses (
 id uuid primary key default gen_random_uuid(), slug text not null unique,
 title text not null check(length(title) between 3 and 200), description text not null default '' check(length(description)<=5000),
 skill_level text not null default 'beginner' check(skill_level in ('beginner','intermediate','advanced')),
 is_published boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.course_modules (
 id uuid primary key default gen_random_uuid(), course_id uuid not null references public.learning_courses(id) on delete cascade,
 title text not null check(length(title) between 3 and 200), position integer not null check(position>0),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(course_id,position)
);
create table public.course_lessons (
 id uuid primary key default gen_random_uuid(), module_id uuid not null references public.course_modules(id) on delete cascade,
 title text not null check(length(title) between 3 and 200), content text not null default '',
 position integer not null check(position>0),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(module_id,position)
);
create table public.course_enrollments (
 id uuid primary key default gen_random_uuid(), student_id uuid not null references public.profiles(id) on delete cascade,
 course_id uuid not null references public.learning_courses(id) on delete restrict,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(student_id,course_id)
);
create table public.student_projects (
 id uuid primary key default gen_random_uuid(), student_id uuid not null references public.profiles(id) on delete cascade,
 title text not null check(length(title) between 3 and 120), description text not null default '' check(length(description)<=3000),
 status text not null default 'planned' check(status in ('planned','in_progress','completed')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(id,student_id)
);
create table public.portfolio_items (
 id uuid primary key default gen_random_uuid(), student_id uuid not null references public.profiles(id) on delete cascade,
 project_id uuid, title text not null check(length(btrim(title)) between 3 and 120),
 description text not null check(length(description) between 10 and 3000),
 project_url text check(project_url is null or (length(project_url)<=2000 and project_url ~ '^https?://')),
 visibility text not null default 'private' check(visibility in ('private','public')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(project_id,student_id) references public.student_projects(id,student_id) on delete set null (project_id)
);
create table public.ai_conversations (
 id uuid primary key default gen_random_uuid(), student_id uuid not null references public.profiles(id) on delete cascade,
 agent text not null check(agent in ('edututor','mentor')), title text not null check(length(title) between 1 and 120),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.ai_messages (
 id uuid primary key default gen_random_uuid(), conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
 sequence integer not null check(sequence>0), role text not null check(role in ('user','assistant')),
 content text not null check(length(btrim(content)) between 1 and 12000),
 provider text, model text,
 created_at timestamptz not null default clock_timestamp(), updated_at timestamptz not null default now(),
 unique(conversation_id,sequence),
 check((role='user' and provider is null and model is null and length(content)<=8000) or
       (role='assistant' and provider is not null and model is not null and length(provider)>0 and length(model)>0))
);
create index student_profiles_university_idx on public.student_profiles(university_id);
create index student_profiles_programme_idx on public.student_profiles(programme_id,university_id);
create index academic_programmes_university_idx on public.academic_programmes(university_id);
create index course_enrollments_course_idx on public.course_enrollments(course_id);
create index portfolio_owner_created_idx on public.portfolio_items(student_id,created_at desc);
create index portfolio_project_idx on public.portfolio_items(project_id,student_id);
create index portfolio_public_idx on public.portfolio_items(created_at desc) where visibility='public';
create index ai_conversations_owner_agent_idx on public.ai_conversations(student_id,agent,created_at desc);

create function public.set_updated_at() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=now(); return new; end $$;
do $$ declare table_name text; begin
 foreach table_name in array array['universities','departments','academic_programmes','profiles','student_profiles',
 'student_interests','student_skills','learning_courses','course_modules','course_lessons','course_enrollments',
 'student_projects','portfolio_items','ai_conversations','ai_messages'] loop
 execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()',table_name);
 end loop; end $$;

create function public.bootstrap_student() returns trigger language plpgsql security definer set search_path='' as $$
declare student_name text;
begin
 student_name=btrim(coalesce(new.raw_user_meta_data->>'full_name','Student'));
 if length(student_name)<2 then student_name='Student'; end if;
 insert into public.profiles(id,full_name) values(new.id,left(student_name,120));
 insert into public.student_profiles(student_id) values(new.id);
 return new;
end $$;
create trigger bootstrap_student after insert on auth.users for each row execute function public.bootstrap_student();
revoke all on function public.bootstrap_student() from public,anon,authenticated;
revoke all on function public.set_updated_at() from public,anon,authenticated;
commit;
