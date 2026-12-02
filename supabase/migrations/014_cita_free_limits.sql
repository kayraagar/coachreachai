-- =============================================================================
-- 014 — Ücretsiz paket sınırları
--   * Soru fotoğrafı: ücretsizde TOPLAM 3 hak (günlük değil); Çita+/Bire Bir günlük 15.
--   * Çita ile sohbet: ücretsizde TOPLAM 3 mesaj; ücretli paketlerde sınırsız.
--   * Program: ücretsizde yalnızca ilk hafta (sohbet önerileri ilk haftanın dışına görev ekleyemez).
-- Ücretsiz haklar tek bir "ömür boyu" kovada tutulur: quota_day = 1970-01-01.
-- Erişim kararı sunucuda; istemci yalnızca gösterir.
-- =============================================================================

insert into public.cita_settings (key, value) values
  ('chat_limits', '{"free": 3, "plus": null, "bire_bir": null}')
on conflict (key) do nothing;

-- Ücretsiz: tek ömür boyu kova. Ücretli: İstanbul günü.
create or replace function public.cita_quota_day(p_student uuid)
returns date language sql security definer set search_path = public stable as $$
  select case when public.cita_effective_tier(p_student) = 'free' then date '1970-01-01' else public.cita_today() end;
$$;
revoke all on function public.cita_quota_day(uuid) from public, anon;
grant execute on function public.cita_quota_day(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Soru fotoğrafı (009'daki fonksiyonların kova farkındalıklı hâli)
-- ---------------------------------------------------------------------------
create or replace function public.cita_photo_quota()
returns jsonb language sql security definer set search_path = public stable as $$
  select jsonb_build_object(
    'day', public.cita_quota_day(auth.uid()),
    'period', case when public.cita_effective_tier(auth.uid()) = 'free' then 'total' else 'day' end,
    'limit', public.cita_photo_limit(auth.uid()),
    'used', coalesce((select used from public.photo_usage
                      where student_id = auth.uid() and day = public.cita_quota_day(auth.uid())), 0),
    'tier', public.cita_effective_tier(auth.uid()));
$$;
revoke all on function public.cita_photo_quota() from public, anon;
grant execute on function public.cita_photo_quota() to authenticated;

create or replace function public.cita_reserve_photo(p_key text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_day date;
  v_limit int;
  v_used int;
  v_req public.photo_requests;
begin
  if v_uid is null then raise exception 'auth_required' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles where id = v_uid and role = 'student') then
    raise exception 'student_only' using errcode = '42501';
  end if;
  if coalesce(length(p_key), 0) not between 8 and 100 then raise exception 'invalid_key'; end if;
  v_day := public.cita_quota_day(v_uid);

  select * into v_req from public.photo_requests where student_id = v_uid and idempotency_key = p_key;
  if found then
    return jsonb_build_object('outcome', 'existing', 'request', to_jsonb(v_req));
  end if;

  insert into public.photo_usage (student_id, day) values (v_uid, v_day) on conflict do nothing;
  select used into v_used from public.photo_usage where student_id = v_uid and day = v_day for update;

  select * into v_req from public.photo_requests where student_id = v_uid and idempotency_key = p_key;
  if found then
    return jsonb_build_object('outcome', 'existing', 'request', to_jsonb(v_req));
  end if;

  v_limit := public.cita_photo_limit(v_uid);
  if v_used >= v_limit then
    return jsonb_build_object('outcome', 'limit', 'used', v_used, 'limit', v_limit);
  end if;

  update public.photo_usage set used = used + 1 where student_id = v_uid and day = v_day;
  insert into public.photo_requests (student_id, idempotency_key, quota_day, charged)
  values (v_uid, p_key, v_day, true) returning * into v_req;
  return jsonb_build_object('outcome', 'reserved', 'request', to_jsonb(v_req), 'used', v_used + 1, 'limit', v_limit);
end;
$$;
revoke all on function public.cita_reserve_photo(text) from public, anon;
grant execute on function public.cita_reserve_photo(text) to authenticated;

-- Ücretsizler için 3 toplam hak: daha önce günlük kovalarda harcananlar sayılır.
-- (Geliştirme verisinde günlük kullananların toplam kovası bir kez doldurulur.)
insert into public.photo_usage (student_id, day, used)
select u.student_id, date '1970-01-01', least(sum(u.used), 1000)::int
from public.photo_usage u
where u.day <> date '1970-01-01' and public.cita_effective_tier(u.student_id) = 'free'
group by u.student_id
on conflict (student_id, day) do nothing;

-- ---------------------------------------------------------------------------
-- Sohbet hakkı
-- ---------------------------------------------------------------------------
create table if not exists public.chat_usage (
  student_id uuid not null references public.profiles(id) on delete cascade,
  day        date not null,
  used       int  not null default 0 check (used >= 0),
  primary key (student_id, day)
);
alter table public.chat_usage enable row level security;
drop policy if exists "chat_usage_select_own" on public.chat_usage;
create policy "chat_usage_select_own" on public.chat_usage for select using (student_id = auth.uid());

-- Her kullanıcı mesajı en fazla bir kez hak düşürür; AI hatasında iade edilir.
create table if not exists public.chat_charges (
  user_message_id uuid primary key references public.chat_messages(id) on delete cascade,
  student_id      uuid not null references public.profiles(id) on delete cascade,
  quota_day       date not null,
  charged         boolean not null default true,
  created_at      timestamptz not null default now()
);
alter table public.chat_charges enable row level security;
drop policy if exists "chat_charges_select_own" on public.chat_charges;
create policy "chat_charges_select_own" on public.chat_charges for select using (student_id = auth.uid());

-- null = sınırsız
create or replace function public.cita_chat_limit(p_student uuid)
returns int language sql security definer set search_path = public stable as $$
  select (value ->> public.cita_effective_tier(p_student))::int
  from public.cita_settings where key = 'chat_limits';
$$;
revoke all on function public.cita_chat_limit(uuid) from public, anon;
grant execute on function public.cita_chat_limit(uuid) to authenticated, service_role;

create or replace function public.cita_chat_quota()
returns jsonb language sql security definer set search_path = public stable as $$
  select jsonb_build_object(
    'period', case when public.cita_effective_tier(auth.uid()) = 'free' then 'total' else 'day' end,
    'limit', public.cita_chat_limit(auth.uid()),
    'used', coalesce((select used from public.chat_usage
                      where student_id = auth.uid() and day = public.cita_quota_day(auth.uid())), 0),
    'tier', public.cita_effective_tier(auth.uid()));
$$;
revoke all on function public.cita_chat_quota() from public, anon;
grant execute on function public.cita_chat_quota() to authenticated;

/*
  Mesaj için hak ayır. outcome: 'reserved' (hak düştü), 'existing' (bu mesaj
  zaten ücretlendirildi), 'limit' (hak yok, düşmedi), 'unlimited'.
*/
create or replace function public.cita_reserve_chat(p_message uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_day date;
  v_limit int;
  v_used int;
begin
  if v_uid is null then raise exception 'auth_required' using errcode = '42501'; end if;
  if not exists (select 1 from public.chat_messages where id = p_message and student_id = v_uid and role = 'user') then
    raise exception 'not_found';
  end if;
  v_limit := public.cita_chat_limit(v_uid);
  if v_limit is null then return jsonb_build_object('outcome', 'unlimited'); end if;
  v_day := public.cita_quota_day(v_uid);

  insert into public.chat_usage (student_id, day) values (v_uid, v_day) on conflict do nothing;
  select used into v_used from public.chat_usage where student_id = v_uid and day = v_day for update;

  if exists (select 1 from public.chat_charges where user_message_id = p_message and charged) then
    return jsonb_build_object('outcome', 'existing', 'used', v_used, 'limit', v_limit);
  end if;
  if v_used >= v_limit then
    return jsonb_build_object('outcome', 'limit', 'used', v_used, 'limit', v_limit);
  end if;

  update public.chat_usage set used = used + 1 where student_id = v_uid and day = v_day;
  insert into public.chat_charges (user_message_id, student_id, quota_day, charged)
  values (p_message, v_uid, v_day, true)
  on conflict (user_message_id) do update set charged = true, quota_day = excluded.quota_day;
  return jsonb_build_object('outcome', 'reserved', 'used', v_used + 1, 'limit', v_limit);
end;
$$;
revoke all on function public.cita_reserve_chat(uuid) from public, anon;
grant execute on function public.cita_reserve_chat(uuid) to authenticated;

-- Yalnızca sunucu: cevap üretilemezse hakkı bir kez iade et.
create or replace function public.cita_refund_chat(p_message uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_c public.chat_charges;
begin
  if auth.role() <> 'service_role' then raise exception 'service_only' using errcode = '42501'; end if;
  select * into v_c from public.chat_charges where user_message_id = p_message for update;
  if not found or not v_c.charged then return; end if;
  update public.chat_usage set used = greatest(0, used - 1) where student_id = v_c.student_id and day = v_c.quota_day;
  update public.chat_charges set charged = false where user_message_id = p_message;
end;
$$;
revoke all on function public.cita_refund_chat(uuid) from public, anon, authenticated;
grant execute on function public.cita_refund_chat(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- Program: ücretsizde yalnızca ilk hafta
-- ---------------------------------------------------------------------------
-- Ücretsiz öğrencinin program penceresi: ilk planın başladığı haftanın Pazartesisi → ilk plan günü + 6
-- (program yarın başlıyorsa bugün de pencerede kalır). Ücretli: null (sınır yok).
create or replace function public.cita_free_plan_window(p_student uuid)
returns daterange language sql security definer set search_path = public stable as $$
  select case when public.cita_effective_tier(p_student) = 'free' then
    (select daterange(first_plan_date - (extract(isodow from first_plan_date)::int - 1), first_plan_date + 7)
     from public.plan_state where student_id = p_student)
  end;
$$;
revoke all on function public.cita_free_plan_window(uuid) from public, anon;
grant execute on function public.cita_free_plan_window(uuid) to authenticated, service_role;

create or replace function public.cita_create_proposal(p_idempotency_key text, p_source text, p_summary text, p_ops jsonb)
returns public.plan_proposals language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_rev bigint;
  v_p public.plan_proposals;
  v_win daterange;
begin
  if v_uid is null then raise exception 'auth_required' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles where id = v_uid and role = 'student') then
    raise exception 'student_only' using errcode = '42501';
  end if;
  if p_source not in ('chat','review','system') then raise exception 'invalid_source'; end if;
  if jsonb_typeof(p_ops) <> 'array' or jsonb_array_length(p_ops) = 0 or jsonb_array_length(p_ops) > 30 then
    raise exception 'invalid_ops';
  end if;
  if coalesce(length(p_idempotency_key), 0) not between 8 and 100 then raise exception 'invalid_key'; end if;

  select * into v_p from public.plan_proposals where student_id = v_uid and idempotency_key = p_idempotency_key;
  if found then return v_p; end if;

  -- Ücretsiz: ilk haftanın dışına görev eklenemez/taşınamaz.
  v_win := public.cita_free_plan_window(v_uid);
  if v_win is not null and exists (
    select 1 from jsonb_array_elements(p_ops) o
    where o->>'op' in ('add', 'update') and not (v_win @> (o->'after'->>'date')::date)
  ) then
    raise exception 'free_week_only' using errcode = 'P0001';
  end if;

  select coalesce((select revision from public.plan_state where student_id = v_uid), 0) into v_rev;
  insert into public.plan_proposals (student_id, created_by, source, summary, ops, base_revision, idempotency_key)
  values (v_uid, v_uid, p_source, left(p_summary, 500), p_ops, v_rev, p_idempotency_key)
  on conflict (student_id, idempotency_key) do nothing
  returning * into v_p;
  if v_p.id is null then
    select * into v_p from public.plan_proposals where student_id = v_uid and idempotency_key = p_idempotency_key;
  end if;
  return v_p;
end;
$$;
revoke all on function public.cita_create_proposal(text, text, text, jsonb) from public, anon;
grant execute on function public.cita_create_proposal(text, text, text, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- Haftalık program (ücretli paketler): sonraki haftaların programı.
-- İstemci @cita/core generateWeekPlan ile üretir; sunucu doğrular ve yazar.
-- Ücretsizde reddedilir (yalnızca ilk hafta).
-- ---------------------------------------------------------------------------
alter table public.study_plan_items drop constraint if exists study_plan_items_source_check;
alter table public.study_plan_items add constraint study_plan_items_source_check
  check (source in ('manual','onboarding','proposal','coach','weekly'));

create or replace function public.cita_add_week(p_start date, p_tasks jsonb, p_target_minutes int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_track text;
  v_task jsonb;
  v_count int;
begin
  if v_uid is null then raise exception 'auth_required' using errcode = '42501'; end if;
  select track into v_track from public.profiles where id = v_uid and role = 'student';
  if v_track is null then raise exception 'student_only' using errcode = '42501'; end if;
  if public.cita_effective_tier(v_uid) = 'free' then raise exception 'free_week_only' using errcode = 'P0001'; end if;
  if p_start is null or extract(isodow from p_start) <> 1
     or p_start < public.cita_today() - 7 or p_start > public.cita_today() + 14 then
    raise exception 'invalid_start';
  end if;
  if jsonb_typeof(p_tasks) <> 'array' or jsonb_array_length(p_tasks) = 0 or jsonb_array_length(p_tasks) > 120 then
    raise exception 'invalid_tasks';
  end if;
  if p_target_minutes is null or p_target_minutes < 30 or p_target_minutes > 6000 then
    raise exception 'invalid_target';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('cita_week:' || v_uid::text || p_start::text, 0));
  if exists (select 1 from public.study_plan_items where student_id = v_uid and source = 'weekly'
             and plan_date between p_start and p_start + 6) then
    return jsonb_build_object('status', 'already_exists', 'task_count', 0);
  end if;

  for v_task in select * from jsonb_array_elements(p_tasks) loop
    if (v_task->>'date')::date not between p_start and p_start + 6
       or coalesce(length(trim(v_task->>'title')), 0) = 0 or length(v_task->>'title') > 300
       or coalesce((v_task->>'minutes')::int, -1) not between 1 and 720
       or coalesce(v_task->>'kind', '') not in ('konu','soru','tekrar','deneme','analiz') then
      raise exception 'invalid_task: %', v_task;
    end if;
  end loop;

  -- Önceden görev olan günlere dokunma (ör. ilk programla çakışan günler).
  insert into public.study_plan_items (student_id, plan_date, subject_id, title, planned_minutes, kind, source, sort_order)
  select v_uid, (t->>'date')::date,
         (select s.id from public.subjects s where s.name = t->>'subject' and s.track = v_track limit 1),
         left(trim(t->>'title'), 300), (t->>'minutes')::int, t->>'kind', 'weekly', (ord - 1)::int
  from jsonb_array_elements(p_tasks) with ordinality as x(t, ord)
  where not exists (select 1 from public.study_plan_items e
                    where e.student_id = v_uid and e.plan_date = (t->>'date')::date and e.source <> 'weekly');
  get diagnostics v_count = row_count;

  insert into public.weekly_targets (student_id, week_start, target_minutes)
  values (v_uid, p_start, p_target_minutes) on conflict do nothing;
  return jsonb_build_object('status', 'created', 'task_count', v_count);
end;
$$;
revoke all on function public.cita_add_week(date, jsonb, int) from public, anon;
grant execute on function public.cita_add_week(date, jsonb, int) to authenticated;
