-- 013: Bire Bir koçluk talepleri — kendi adına tek açık talep, başkası göremez, yönetici yönetir.
\set QUIET on
set client_min_messages = notice;

do $$
declare v_s uuid; v_o uuid; v_admin uuid; r jsonb; r2 jsonb;
begin
  v_s := tests.create_user('cr-s@test', '{"role":"student","track":"YKS"}');
  v_o := tests.create_user('cr-o@test', '{"role":"student","track":"LGS"}');
  v_admin := tests.create_user('cr-admin@test', '{"role":"coach"}');
  update public.profiles set is_admin = true where id = v_admin;

  perform tests.login(v_s);
  r := public.cita_request_coaching('Ayşe Yılmaz', '0532 123 45 67', 'whatsapp', 'akşam', '12. sınıf', 'İTÜ Bilgisayar', 'Matematikte zorlanıyorum');
  perform tests.eq(r->>'status', 'created', 'request created');
  perform tests.eq((select track from public.coaching_requests where id = (r->>'id')::uuid), 'YKS', 'track copied from profile');
  r2 := public.cita_request_coaching('Ayşe Yılmaz', '0532 123 45 67', 'telefon', null, null, null, null);
  perform tests.eq(r2->>'status', 'already_open', 'second submit returns the open request');
  perform tests.eq(r2->>'id', r->>'id', 'same request id');
  perform tests.eq((select count(*)::int from public.coaching_requests where student_id = v_s), 1, 'no duplicate row');
  perform tests.throws($q$insert into public.coaching_requests (student_id, full_name, phone) values ((select id from public.profiles where email = 'cr-o@test'), 'X Y', '05321234567')$q$,
    'cannot create a request for someone else', '%row-level security%');
  update public.coaching_requests set status = 'matched';
  perform tests.eq((select status from public.coaching_requests where id = (r->>'id')::uuid), 'new', 'student cannot change status');
  perform tests.logout();

  perform tests.login(v_o);
  perform tests.eq((select count(*)::int from public.coaching_requests), 0, 'other student sees nothing');
  perform tests.throws($q$select public.cita_request_coaching('Ali Veli', '12', 'telefon', null, null, null, null)$q$, 'phone format checked', '%phone%');
  perform tests.throws($q$select public.cita_request_coaching('Ali Veli', '05321234567', 'güvercin', null, null, null, null)$q$, 'contact preference checked', '%contact_pref%');
  perform tests.logout();

  perform tests.login(v_admin);
  perform tests.eq((select count(*)::int from public.coaching_requests), 1, 'admin sees all requests');
  update public.coaching_requests set status = 'contacted', updated_at = now() where id = (r->>'id')::uuid;
  perform tests.eq((select status from public.coaching_requests where id = (r->>'id')::uuid), 'contacted', 'admin updates status');
  update public.coaching_requests set status = 'closed' where id = (r->>'id')::uuid;
  perform tests.logout();

  perform tests.login(v_s);
  r2 := public.cita_request_coaching('Ayşe Yılmaz', '+90 532 123 45 67', 'telefon', 'farketmez', null, null, null);
  perform tests.eq(r2->>'status', 'created', 'new request allowed after the previous one is closed');
  perform tests.logout();
end $$;
