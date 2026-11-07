begin;
create function public.save_student_profile(p_full_name text,p_university_id uuid,p_programme_id uuid,
 p_study_level smallint,p_career_goal text,p_complete_onboarding boolean default false)
returns void language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 update public.profiles set full_name=p_full_name where id=auth.uid();
 update public.student_profiles set university_id=p_university_id,programme_id=p_programme_id,
 study_level=p_study_level,career_goal=p_career_goal,onboarding_completed=onboarding_completed or p_complete_onboarding
 where student_id=auth.uid();
 if not found then raise exception 'Student profile not found'; end if;
end $$;
revoke all on function public.save_student_profile(text,uuid,uuid,smallint,text,boolean) from public,anon;
grant execute on function public.save_student_profile(text,uuid,uuid,smallint,text,boolean) to authenticated;

create function public.enroll_course(p_course_id uuid) returns void language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if not exists(select 1 from public.learning_courses where id=p_course_id and is_published) then
 raise exception 'Course unavailable' using errcode='23514'; end if;
 insert into public.course_enrollments(student_id,course_id) values(auth.uid(),p_course_id)
 on conflict(student_id,course_id) do nothing;
end $$;
revoke all on function public.enroll_course(uuid) from public,anon;
grant execute on function public.enroll_course(uuid) to authenticated;

create function public.append_ai_turn(p_student_id uuid,p_conversation_id uuid,p_agent text,
 p_user_content text,p_assistant_content text,p_provider text,p_model text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare conversation uuid; next_sequence integer; answer public.ai_messages;
begin
 if auth.role() is distinct from 'service_role' then raise exception 'Server only' using errcode='42501'; end if;
 if p_conversation_id is null then
 insert into public.ai_conversations(student_id,agent,title)
 values(p_student_id,p_agent,left(btrim(p_user_content),120)) returning id into conversation;
 else
 select id into conversation from public.ai_conversations where id=p_conversation_id and student_id=p_student_id and agent=p_agent for update;
 if conversation is null then raise exception 'Conversation unavailable' using errcode='42501'; end if;
 end if;
 select coalesce(max(sequence),0)+1 into next_sequence from public.ai_messages where conversation_id=conversation;
 insert into public.ai_messages(conversation_id,sequence,role,content)
 values(conversation,next_sequence,'user',p_user_content);
 insert into public.ai_messages(conversation_id,sequence,role,content,provider,model)
 values(conversation,next_sequence+1,'assistant',p_assistant_content,p_provider,p_model) returning * into answer;
 update public.ai_conversations set updated_at=now() where id=conversation;
 return jsonb_build_object('conversationId',conversation,'message',
 jsonb_build_object('id',answer.id,'role',answer.role,'content',answer.content,'created_at',answer.created_at));
end $$;
revoke all on function public.append_ai_turn(uuid,uuid,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.append_ai_turn(uuid,uuid,text,text,text,text,text) to service_role;
commit;
