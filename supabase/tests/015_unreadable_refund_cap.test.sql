-- 015: okunamayan fotoğraf iadesi tavanlı (ücretsiz toplam 2, Çita+ günde 5); 'failed' her zaman iade.
\set QUIET on
set client_min_messages = notice;

do $$
declare
  v_f uuid; v_p uuid; v_req uuid; i int; v_pr public.photo_requests;
begin
  v_f := tests.create_user('rc-free@test', '{"role":"student","track":"LGS"}');
  v_p := tests.create_user('rc-plus@test', '{"role":"student","track":"YKS"}');
  insert into public.subscriptions (student_id, payer_id, tier, status, provider, product_id, original_transaction_id, expires_at)
  values (v_p, v_p, 'plus', 'active', 'test', 'cita_plus_monthly', 'rc-tx-plus', now() + interval '30 days');

  -- Ücretsiz: 2 okunamayan iade edilir, 3.sü hak düşürür
  for i in 1..3 loop
    perform tests.login(v_f);
    perform tests.eq(public.cita_reserve_photo('rc-free-' || i)->>'outcome', 'reserved', 'free reserve #' || i);
    select id into v_req from public.photo_requests where student_id = v_f and idempotency_key = 'rc-free-' || i;
    perform tests.logout();
    perform tests.login_service();
    v_pr := public.cita_finish_photo(v_req, 'unreadable');
    perform tests.eq(v_pr.refunded, i <= 2, 'free unreadable #' || i || ' refunded = ' || (i <= 2));
    perform tests.logout();
  end loop;
  perform tests.login(v_f);
  perform tests.eq((public.cita_photo_quota()->>'used')::int, 1, 'only the uncapped unreadable photo is charged');
  perform tests.eq((public.cita_photo_quota()->>'refundsLeft')::int, 0, 'no refunds left');
  perform tests.eq(public.cita_reserve_photo('rc-free-4')->>'outcome', 'reserved', 'next photo reserved');
  select id into v_req from public.photo_requests where student_id = v_f and idempotency_key = 'rc-free-4';
  perform tests.logout();

  -- 'failed' (bizim hatamız) tavana takılmaz
  perform tests.login_service();
  v_pr := public.cita_finish_photo(v_req, 'failed');
  perform tests.ok(v_pr.refunded, 'failed photo always refunded');
  v_pr := public.cita_finish_photo(v_req, 'failed');
  perform tests.logout();
  perform tests.login(v_f);
  perform tests.eq((public.cita_photo_quota()->>'used')::int, 1, 'failed refunded exactly once');
  perform tests.logout();

  -- Çita+: günde 5 iade
  perform tests.login(v_p);
  perform tests.eq((public.cita_photo_quota()->>'refundsLeft')::int, 5, 'plus has 5 refunds per day');
  perform tests.logout();
end $$;
