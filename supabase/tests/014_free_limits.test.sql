-- 014: ücretsiz paket — toplam 3 soru, toplam 3 sohbet mesajı (iade, idempotency), ilk hafta sınırı; ücretli günlük/sınırsız.
\set QUIET on
set client_min_messages = notice;

do $$
declare
  v_f uuid; v_p uuid; r jsonb; i int; v_msg uuid; v_msgs uuid[] := '{}'; v_mon date;
begin
  v_f := tests.create_user('fl-free@test', '{"role":"student","track":"YKS"}');
  v_p := tests.create_user('fl-plus@test', '{"role":"student","track":"YKS"}');
  insert into public.subscriptions (student_id, payer_id, tier, status, provider, product_id, original_transaction_id, expires_at)
  values (v_p, v_p, 'plus', 'active', 'test', 'cita_plus_monthly', 'fl-tx-plus', now() + interval '30 days');

  -- Soru: ücretsizde toplam 3, gün değişse de yenilenmez
  perform tests.login(v_f);
  perform tests.eq(public.cita_photo_quota()->>'period', 'total', 'free photo quota is total');
  for i in 1..3 loop
    perform tests.eq(public.cita_reserve_photo('fl-photo-' || i)->>'outcome', 'reserved', 'free photo #' || i);
  end loop;
  perform tests.eq(public.cita_reserve_photo('fl-photo-4')->>'outcome', 'limit', '4th free photo blocked');
  perform tests.logout();
  perform tests.login(v_f);
  perform tests.eq((public.cita_photo_quota()->>'used')::int, 3, 'free photo usage persists');
  perform tests.logout();

  -- Çita+: günlük 10 (017), ertesi gün yenilenir
  perform tests.login(v_p);
  perform tests.eq(public.cita_photo_quota()->>'period', 'day', 'plus photo quota is daily');
  perform tests.eq(public.cita_reserve_photo('fl-plus-1')->>'outcome', 'reserved', 'plus photo reserved');
  perform tests.logout();
  update public.photo_usage set day = day - 1 where student_id = v_p;
  perform tests.login(v_p);
  perform tests.eq((public.cita_photo_quota()->>'used')::int, 0, 'plus daily usage resets');
  perform tests.logout();

  -- Sohbet: ücretsizde toplam 3 mesaj
  perform tests.login(v_f);
  perform tests.eq((public.cita_chat_quota()->>'limit')::int, 3, 'free chat limit 3');
  for i in 1..4 loop
    insert into public.chat_messages (student_id, role, content, client_id) values (v_f, 'user', 'soru ' || i, 'fl-chat-000' || i) returning id into v_msg;
    v_msgs := v_msgs || v_msg;
  end loop;
  for i in 1..3 loop
    perform tests.eq(public.cita_reserve_chat(v_msgs[i])->>'outcome', 'reserved', 'chat #' || i);
  end loop;
  perform tests.eq(public.cita_reserve_chat(v_msgs[1])->>'outcome', 'existing', 'retry same message does not charge');
  perform tests.eq(public.cita_reserve_chat(v_msgs[4])->>'outcome', 'limit', '4th chat message blocked');
  perform tests.eq((public.cita_chat_quota()->>'used')::int, 3, 'chat used = 3');
  perform tests.throws(format('select public.cita_refund_chat(%L)', v_msgs[2]), 'student cannot refund', '%permission denied%');
  perform tests.throws(format('select public.cita_reserve_chat(%L)', gen_random_uuid()), 'unknown message rejected', '%not_found%');
  perform tests.logout();

  -- AI hatası: hak bir kez iade edilir
  perform tests.login_service();
  perform public.cita_refund_chat(v_msgs[2]);
  perform public.cita_refund_chat(v_msgs[2]);
  perform tests.logout();
  perform tests.login(v_f);
  perform tests.eq((public.cita_chat_quota()->>'used')::int, 2, 'chat refunded exactly once');
  perform tests.eq(public.cita_reserve_chat(v_msgs[4])->>'outcome', 'reserved', 'refunded chat slot usable');
  perform tests.logout();

  -- Çita+: günlük 30 mesaj (016), ertesi gün yenilenir
  perform tests.login(v_p);
  perform tests.eq((public.cita_chat_quota()->>'limit')::int, 30, 'plus chat limit 30/day');
  perform tests.eq(public.cita_chat_quota()->>'period', 'day', 'plus chat quota is daily');
  insert into public.chat_messages (student_id, role, content, client_id) values (v_p, 'user', 'merhaba', 'fl-chat-plus1') returning id into v_msg;
  perform tests.eq(public.cita_reserve_chat(v_msg)->>'outcome', 'reserved', 'plus chat counted');
  perform tests.logout();
  update public.chat_usage set used = 30 where student_id = v_p;
  perform tests.login(v_p);
  insert into public.chat_messages (student_id, role, content, client_id) values (v_p, 'user', 'bir daha', 'fl-chat-plus2') returning id into v_msg;
  perform tests.eq(public.cita_reserve_chat(v_msg)->>'outcome', 'limit', 'plus 31st message blocked');
  perform tests.logout();
  update public.chat_usage set day = day - 1 where student_id = v_p;
  perform tests.login(v_p);
  perform tests.eq(public.cita_reserve_chat(v_msg)->>'outcome', 'reserved', 'plus chat resets next day');
  perform tests.logout();

  -- Program: ücretsizde ilk haftanın dışına öneri yok; yeni hafta oluşturamaz. Çita+ oluşturur.
  v_mon := public.cita_today() - (extract(isodow from public.cita_today())::int - 1);
  insert into public.plan_state (student_id, revision, first_plan_date) values (v_f, 1, v_mon), (v_p, 1, v_mon)
  on conflict (student_id) do update set first_plan_date = excluded.first_plan_date;
  perform tests.login(v_f);
  perform tests.ok((public.cita_create_proposal('fl-prop-1', 'chat', 'ilk hafta', jsonb_build_array(jsonb_build_object('op','add','after', jsonb_build_object('date', v_mon + 2, 'title', 'Matematik', 'minutes', 30))))).id is not null,
    'free proposal inside first week allowed');
  update public.plan_state set first_plan_date = v_mon + 1 where student_id = v_f;
  perform tests.ok((public.cita_create_proposal('fl-prop-3', 'chat', 'bugün', jsonb_build_array(jsonb_build_object('op','add','after', jsonb_build_object('date', v_mon, 'title', 'Türkçe', 'minutes', 20))))).id is not null,
    'plan starting tomorrow: same-week day before it still allowed');
  perform tests.throws(format('select public.cita_create_proposal(''fl-prop-2'', ''chat'', ''x'', %L::jsonb)',
    jsonb_build_array(jsonb_build_object('op','add','after', jsonb_build_object('date', v_mon + 9, 'title', 'Fizik', 'minutes', 30))) ), 'free proposal beyond first week blocked', '%free_week_only%');
  perform tests.throws(format('select public.cita_add_week(%L, %L::jsonb, 300)', v_mon + 7,
    '[{"date":"' || (v_mon + 7) || '","subject":"Matematik","kind":"soru","title":"Problemler","minutes":40}]'), 'free cannot add a new week', '%free_week_only%');
  perform tests.logout();

  perform tests.login(v_p);
  r := public.cita_add_week(v_mon + 7, ('[{"date":"' || (v_mon + 7) || '","subject":"Matematik","kind":"soru","title":"Problemler","minutes":40},'
                                        || '{"date":"' || (v_mon + 8) || '","subject":"Fizik","kind":"konu","title":"Kuvvet","minutes":30}]')::jsonb, 300);
  perform tests.eq(r->>'status', 'created', 'plus adds next week');
  perform tests.eq((r->>'task_count')::int, 2, 'two tasks written');
  r := public.cita_add_week(v_mon + 7, ('[{"date":"' || (v_mon + 7) || '","subject":"Matematik","kind":"soru","title":"X","minutes":40}]')::jsonb, 300);
  perform tests.eq(r->>'status', 'already_exists', 'second call does not duplicate');
  perform tests.throws(format('select public.cita_add_week(%L, ''[]''::jsonb, 300)', v_mon + 8), 'week must start on Monday', '%invalid_start%');
  perform tests.logout();
end $$;
