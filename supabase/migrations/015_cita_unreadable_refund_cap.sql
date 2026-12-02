-- =============================================================================
-- 015 — Okunamayan fotoğraf iadesine tavan
-- Okunamayan fotoğrafı okumaya çalışmak da yapay zekâ maliyeti doğurur. İade
-- sınırsız olursa bulanık fotoğraf gönderip durmak maliyeti sınırsız yapar.
--   * Ücretsiz: toplam 2 iade (tek ömür boyu kova, bkz. 014).
--   * Çita+/Bire Bir: günde 5 iade.
-- Tavan dolunca okunamayan fotoğraf hak düşürür. 'failed' (bizim tarafımızdaki
-- hata) her zaman iade edilir.
-- =============================================================================

insert into public.cita_settings (key, value) values
  ('photo_unreadable_refunds', '{"free": 2, "plus": 5, "bire_bir": 5}')
on conflict (key) do nothing;

alter table public.photo_usage add column if not exists refunds int not null default 0 check (refunds >= 0);
alter table public.photo_requests add column if not exists refunded boolean not null default false;

create or replace function public.cita_photo_refund_limit(p_student uuid)
returns int language sql security definer set search_path = public stable as $$
  select coalesce((select (value ->> public.cita_effective_tier(p_student))::int
                   from public.cita_settings where key = 'photo_unreadable_refunds'), 2);
$$;
revoke all on function public.cita_photo_refund_limit(uuid) from public, anon;
grant execute on function public.cita_photo_refund_limit(uuid) to authenticated, service_role;

create or replace function public.cita_finish_photo(
  p_request uuid, p_status text, p_fields jsonb default '{}'::jsonb
) returns public.photo_requests language plpgsql security definer set search_path = public as $$
declare
  v_req public.photo_requests;
  v_refunds int;
begin
  if auth.role() <> 'service_role' then raise exception 'service_only' using errcode = '42501'; end if;
  if p_status not in ('hint', 'unreadable', 'failed') then raise exception 'invalid_status'; end if;
  select * into v_req from public.photo_requests where id = p_request for update;
  if not found then raise exception 'not_found'; end if;

  if p_status = 'failed' and v_req.charged then
    update public.photo_usage set used = greatest(0, used - 1)
    where student_id = v_req.student_id and day = v_req.quota_day;
    v_req.charged := false;
    v_req.refunded := true;
  elsif p_status = 'unreadable' and v_req.charged then
    select refunds into v_refunds from public.photo_usage
    where student_id = v_req.student_id and day = v_req.quota_day for update;
    if coalesce(v_refunds, 0) < public.cita_photo_refund_limit(v_req.student_id) then
      update public.photo_usage set used = greatest(0, used - 1), refunds = refunds + 1
      where student_id = v_req.student_id and day = v_req.quota_day;
      v_req.charged := false;
      v_req.refunded := true;
    end if;
  end if;

  update public.photo_requests set
    status = p_status,
    charged = v_req.charged,
    refunded = v_req.refunded,
    image_path = coalesce(p_fields->>'image_path', image_path),
    subject = coalesce(p_fields->>'subject', subject),
    topic = coalesce(p_fields->>'topic', topic),
    question_text = coalesce(p_fields->>'question_text', question_text),
    hint = coalesce(p_fields->>'hint', hint),
    solution = coalesce(p_fields->'solution', solution),
    provider = coalesce(p_fields->>'provider', provider)
  where id = p_request returning * into v_req;
  return v_req;
end;
$$;
revoke all on function public.cita_finish_photo(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.cita_finish_photo(uuid, text, jsonb) to service_role;

-- Kotaya kalan iade hakkını ekle (ekranda gösterilir).
create or replace function public.cita_photo_quota()
returns jsonb language sql security definer set search_path = public stable as $$
  select jsonb_build_object(
    'day', public.cita_quota_day(auth.uid()),
    'period', case when public.cita_effective_tier(auth.uid()) = 'free' then 'total' else 'day' end,
    'limit', public.cita_photo_limit(auth.uid()),
    'used', coalesce((select used from public.photo_usage
                      where student_id = auth.uid() and day = public.cita_quota_day(auth.uid())), 0),
    'refundsLeft', greatest(0, public.cita_photo_refund_limit(auth.uid())
                     - coalesce((select refunds from public.photo_usage
                                 where student_id = auth.uid() and day = public.cita_quota_day(auth.uid())), 0)),
    'tier', public.cita_effective_tier(auth.uid()));
$$;
revoke all on function public.cita_photo_quota() from public, anon;
grant execute on function public.cita_photo_quota() to authenticated;
