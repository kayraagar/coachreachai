-- 018: program girdileri — öğrenci yalnızca kendininkini yazar/okur, koçu okur; tarih ve boyut sınırları.
\set QUIET on
set client_min_messages = notice;

do $$
declare v_coach uuid; v_code text; v_s uuid; v_o uuid; r public.plan_inputs;
begin
  v_coach := tests.create_user('pi-coach@test', '{"role":"coach"}');
  select invite_code into v_code from public.profiles where id = v_coach;
  v_s := tests.create_user('pi-s@test', jsonb_build_object('role','student','track','YKS','coach_code',v_code));
  v_o := tests.create_user('pi-o@test', '{"role":"student","track":"LGS"}');

  perform tests.login(v_s);
  r := public.cita_save_plan_inputs('{"track":"YKS","studyStyle":"soru","weakTopics":[{"subject":"Fizik (AYT)","topic":"Basit Harmonik Hareket"}]}',
                                    public.cita_today() + 1, date '2027-06-19');
  perform tests.eq(r.exam_date, date '2027-06-19', 'inputs saved');
  r := public.cita_save_plan_inputs('{"track":"YKS","studyStyle":"konu"}', public.cita_today() + 1, date '2027-06-19');
  perform tests.eq(r.profile->>'studyStyle', 'konu', 'second save updates (upsert)');
  perform tests.eq((select count(*)::int from public.plan_inputs where student_id = v_s), 1, 'single row per student');
  perform tests.throws($q$select public.cita_save_plan_inputs('{"track":"KPSS"}', public.cita_today(), date '2027-06-19')$q$, 'track validated', '%invalid_profile%');
  perform tests.throws($q$select public.cita_save_plan_inputs('{"track":"YKS"}', public.cita_today(), public.cita_today())$q$, 'exam after start', '%invalid_exam_date%');
  perform tests.throws($q$select public.cita_save_plan_inputs('{"track":"YKS"}', public.cita_today() - 60, date '2027-06-19')$q$, 'start near today', '%invalid_start%');
  perform tests.throws(format('insert into public.plan_inputs (student_id, profile, season_start, exam_date) values (%L, ''{}'', current_date, current_date + 10)', v_s),
    'no direct writes', '%row-level security%');
  perform tests.logout();

  perform tests.login(v_o);
  perform tests.eq((select count(*)::int from public.plan_inputs), 0, 'other student sees nothing');
  perform tests.logout();
  perform tests.login(v_coach);
  perform tests.eq((select count(*)::int from public.plan_inputs where student_id = v_s), 1, 'linked coach can read');
  perform tests.logout();
end $$;
