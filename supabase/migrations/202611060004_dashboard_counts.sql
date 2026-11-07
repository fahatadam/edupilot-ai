begin;
create function public.student_dashboard_counts() returns jsonb
language sql security invoker set search_path='' as $$
 select jsonb_build_object(
  'enrolledCourses',(select count(*) from public.course_enrollments where student_id=auth.uid()),
  'portfolioItems',(select count(*) from public.portfolio_items where student_id=auth.uid()),
  'conversations',(select count(*) from public.ai_conversations where student_id=auth.uid())
 );
$$;
revoke all on function public.student_dashboard_counts() from public,anon;
grant execute on function public.student_dashboard_counts() to authenticated;
commit;
