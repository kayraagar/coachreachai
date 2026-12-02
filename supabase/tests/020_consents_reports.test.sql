-- 020: onaylar (koşullar, yapay zekâ izni ver/geri al) ve yapay zekâ yanıtı bildirme.
\set QUIET on
set client_min_messages = notice;

do $$
declare v_s uuid; v_o uuid; v_admin uuid; v_msg uuid; v_other_msg uuid; r public.user_consents;
begin
  v_s := tests.create_user('cn-s@test', '{"role":"student","track":"YKS"}');
  v_o := tests.create_user('cn-o@test', '{"role":"student","track":"LGS"}');
  v_admin := tests.create_user('cn-admin@test', '{"role":"coach"}');
  update public.profiles set is_admin = true where id = v_admin;

  perform tests.login(v_s);
  perform tests.ok(not public.cita_ai_allowed(v_s), 'no AI consent by default');
  r := public.cita_record_consent('terms', '2026-11-27');
  perform tests.ok(r.terms_at is not null, 'terms recorded');
  r := public.cita_record_consent('ai', '2026-11-27', true);
  perform tests.ok(public.cita_ai_allowed(v_s), 'AI consent granted');
  r := public.cita_record_consent('ai', '2026-11-27', false);
  perform tests.ok(not public.cita_ai_allowed(v_s), 'AI consent revoked');
  r := public.cita_record_consent('ai', '2026-11-27', true);
  perform tests.ok(public.cita_ai_allowed(v_s), 'AI consent re-granted');
  perform tests.throws($q$select public.cita_record_consent('terms', '2026-11-27', false)$q$, 'terms cannot be revoked', '%terms_cannot_be_revoked%');
  perform tests.throws($q$select public.cita_record_consent('pazarlama', '1')$q$, 'unknown kind rejected', '%invalid_kind%');
  perform tests.throws(format('insert into public.user_consents (user_id, ai_granted_at) values (%L, now())', v_o), 'no direct consent writes', '%row-level security%');

  insert into public.chat_messages (student_id, role, content, client_id) values (v_s, 'user', 'soru', 'cn-chat-0001') returning id into v_msg;
  insert into public.ai_reports (user_id, chat_message_id, reason) values (v_s, v_msg, 'yanlis');
  perform tests.eq((select count(*)::int from public.ai_reports where user_id = v_s), 1, 'student reports own message');
  perform tests.logout();

  perform tests.login(v_o);
  perform tests.eq((select count(*)::int from public.user_consents), 0, 'other student cannot see consents');
  perform tests.eq((select count(*)::int from public.ai_reports), 0, 'other student cannot see reports');
  perform tests.throws(format('insert into public.ai_reports (user_id, chat_message_id, reason) values (%L, %L, ''uygunsuz'')', v_o, v_msg),
    'cannot report someone else''s message', '%row-level security%');
  perform tests.logout();

  perform tests.login(v_admin);
  perform tests.eq((select count(*)::int from public.ai_reports), 1, 'admin sees reports');
  update public.ai_reports set status = 'reviewed';
  perform tests.eq((select status from public.ai_reports limit 1), 'reviewed', 'admin marks reviewed');
  perform tests.logout();

  -- Hesap silme: bildirimi ve onayı olan kullanıcı sorunsuz silinir (App Store 5.1.1(v)).
  delete from auth.users where id = v_s;
  perform tests.eq((select count(*)::int from public.ai_reports where user_id = v_s), 0, 'reports removed with account');
  perform tests.eq((select count(*)::int from public.user_consents where user_id = v_s), 0, 'consents removed with account');
end $$;
