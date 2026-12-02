-- ============================================================================
-- MIGRATION 013 — Çita Bire Bir koçluk talepleri
-- ============================================================================
-- Bire Bir artık mağazadan doğrudan satın alınmaz: öğrenci uygulamadan bir
-- koçluk talep formu doldurur, ekip iletişime geçip koç havuzundan eşleştirir.
-- - Öğrenci yalnızca kendi adına talep oluşturur ve kendi taleplerini görür.
-- - Aynı anda tek açık talep (new / contacted): tekrar gönderim çift kayıt yazmaz.
-- - Yönetici (is_admin) tümünü görür ve durumunu günceller.
-- Idempotenttir.
-- ============================================================================

create table if not exists public.coaching_requests (
  id            uuid primary key default gen_random_uuid(),
  student_id    uuid not null references public.profiles(id) on delete cascade,
  full_name     text not null check (char_length(trim(full_name)) between 2 and 120),
  phone         text not null check (phone ~ '^[0-9+() -]{10,20}$'),
  contact_pref  text not null default 'telefon' check (contact_pref in ('telefon', 'whatsapp', 'e-posta')),
  contact_time  text check (contact_time is null or contact_time in ('sabah', 'öğlen', 'akşam', 'farketmez')),
  track         text check (track is null or track in ('YKS', 'LGS')),
  grade         text check (grade is null or char_length(grade) <= 40),
  goal          text check (goal is null or char_length(goal) <= 200),
  notes         text check (notes is null or char_length(notes) <= 1000),
  status        text not null default 'new' check (status in ('new', 'contacted', 'matched', 'closed')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create unique index if not exists coaching_requests_one_open
  on public.coaching_requests (student_id) where status in ('new', 'contacted');
create index if not exists coaching_requests_status_idx on public.coaching_requests (status, created_at desc);

alter table public.coaching_requests enable row level security;

drop policy if exists "coaching_requests_insert_own" on public.coaching_requests;
create policy "coaching_requests_insert_own" on public.coaching_requests for insert
  with check (student_id = auth.uid() and status = 'new');

drop policy if exists "coaching_requests_select" on public.coaching_requests;
create policy "coaching_requests_select" on public.coaching_requests for select
  using (student_id = auth.uid() or public.is_admin());

drop policy if exists "coaching_requests_admin_update" on public.coaching_requests;
create policy "coaching_requests_admin_update" on public.coaching_requests for update
  using (public.is_admin()) with check (public.is_admin());

-- Öğrenci formu: açık talep varsa onu döndürür (çift kayıt yok), yoksa yenisini yazar.
create or replace function public.cita_request_coaching(
  p_full_name text, p_phone text, p_contact_pref text, p_contact_time text, p_grade text, p_goal text, p_notes text
) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_track text;
  v_row public.coaching_requests;
begin
  if v_uid is null then raise exception 'auth_required' using errcode = '42501'; end if;
  select * into v_row from public.coaching_requests where student_id = v_uid and status in ('new', 'contacted');
  if found then
    return jsonb_build_object('status', 'already_open', 'id', v_row.id, 'created_at', v_row.created_at);
  end if;
  select track into v_track from public.profiles where id = v_uid;
  insert into public.coaching_requests (student_id, full_name, phone, contact_pref, contact_time, track, grade, goal, notes)
  values (v_uid, trim(p_full_name), regexp_replace(trim(p_phone), '\s+', ' ', 'g'), coalesce(nullif(p_contact_pref, ''), 'telefon'),
          nullif(p_contact_time, ''), case when v_track in ('YKS', 'LGS') then v_track end,
          nullif(trim(coalesce(p_grade, '')), ''), nullif(trim(coalesce(p_goal, '')), ''), nullif(trim(coalesce(p_notes, '')), ''))
  returning * into v_row;
  return jsonb_build_object('status', 'created', 'id', v_row.id, 'created_at', v_row.created_at);
exception when unique_violation then
  -- Eşzamanlı iki gönderim: ikincisi açık talebi döndürür.
  select * into v_row from public.coaching_requests where student_id = v_uid and status in ('new', 'contacted');
  return jsonb_build_object('status', 'already_open', 'id', v_row.id, 'created_at', v_row.created_at);
end;
$$;

revoke all on function public.cita_request_coaching(text, text, text, text, text, text, text) from public, anon;
grant execute on function public.cita_request_coaching(text, text, text, text, text, text, text) to authenticated;
