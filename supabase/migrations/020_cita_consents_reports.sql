-- =============================================================================
-- 020 — Onaylar (kullanım koşulları/KVKK, yapay zekâ veri paylaşımı) ve
--       yapay zekâ yanıtı bildirme
-- App Store 5.1.2(i): kişisel veri üçüncü taraf yapay zekâya (Anthropic)
-- gönderilmeden önce açık izin alınmalı. İzin sunucuda tutulur; sohbet ve soru
-- fotoğrafı uçları izin yoksa yapay zekâyı çağırmaz. İzin geri alınabilir.
-- =============================================================================

create table if not exists public.user_consents (
  user_id        uuid primary key references public.profiles(id) on delete cascade,
  terms_version  text,
  terms_at       timestamptz,
  ai_version     text,
  ai_granted_at  timestamptz,
  ai_revoked_at  timestamptz,
  updated_at     timestamptz not null default now()
);
alter table public.user_consents enable row level security;
drop policy if exists "user_consents_select_own" on public.user_consents;
create policy "user_consents_select_own" on public.user_consents for select using (user_id = auth.uid());
-- Yazma yalnızca RPC ile.

/*
  p_kind: 'terms' (kullanım koşulları + gizlilik/KVKK okundu) | 'ai' (yapay zekâ ile işleme ve
  yurt dışına aktarım izni). p_granted=false yalnızca 'ai' için (izni geri alma).
*/
create or replace function public.cita_record_consent(p_kind text, p_version text, p_granted boolean default true)
returns public.user_consents language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_row public.user_consents;
begin
  if v_uid is null then raise exception 'auth_required' using errcode = '42501'; end if;
  if p_kind not in ('terms', 'ai') then raise exception 'invalid_kind'; end if;
  if coalesce(length(p_version), 0) not between 1 and 40 then raise exception 'invalid_version'; end if;
  if p_kind = 'terms' and not p_granted then raise exception 'terms_cannot_be_revoked'; end if;

  insert into public.user_consents (user_id) values (v_uid) on conflict do nothing;
  if p_kind = 'terms' then
    update public.user_consents set terms_version = p_version, terms_at = now(), updated_at = now() where user_id = v_uid;
  elsif p_granted then
    update public.user_consents set ai_version = p_version, ai_granted_at = now(), ai_revoked_at = null, updated_at = now() where user_id = v_uid;
  else
    update public.user_consents set ai_revoked_at = now(), updated_at = now() where user_id = v_uid;
  end if;
  select * into v_row from public.user_consents where user_id = v_uid;
  return v_row;
end;
$$;
revoke all on function public.cita_record_consent(text, text, boolean) from public, anon;
grant execute on function public.cita_record_consent(text, text, boolean) to authenticated;

-- Sunucu (servis rolü ya da kullanıcının kendisi) için: yapay zekâ izni geçerli mi?
create or replace function public.cita_ai_allowed(p_user uuid)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.user_consents
                 where user_id = p_user and ai_granted_at is not null and ai_revoked_at is null);
$$;
revoke all on function public.cita_ai_allowed(uuid) from public, anon;
grant execute on function public.cita_ai_allowed(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Yapay zekâ yanıtı bildirme (yanlış, uygunsuz ya da zararlı içerik)
-- ---------------------------------------------------------------------------
create table if not exists public.ai_reports (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.profiles(id) on delete cascade,
  chat_message_id  uuid references public.chat_messages(id) on delete set null,
  photo_request_id uuid references public.photo_requests(id) on delete set null,
  reason           text not null check (reason in ('yanlis', 'uygunsuz', 'zararli', 'diger')),
  note             text not null default '' check (char_length(note) <= 500),
  status           text not null default 'new' check (status in ('new', 'reviewed')),
  created_at       timestamptz not null default now(),
  check (chat_message_id is not null or photo_request_id is not null)
);
create index if not exists idx_ai_reports_status on public.ai_reports(status, created_at desc);
alter table public.ai_reports enable row level security;
drop policy if exists "ai_reports_insert_own" on public.ai_reports;
create policy "ai_reports_insert_own" on public.ai_reports for insert
  with check (
    user_id = auth.uid()
    and (chat_message_id is null or exists (select 1 from public.chat_messages m where m.id = chat_message_id and m.student_id = auth.uid()))
    and (photo_request_id is null or exists (select 1 from public.photo_requests p where p.id = photo_request_id and p.student_id = auth.uid()))
  );
drop policy if exists "ai_reports_select" on public.ai_reports;
create policy "ai_reports_select" on public.ai_reports for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "ai_reports_admin_update" on public.ai_reports;
create policy "ai_reports_admin_update" on public.ai_reports for update using (public.is_admin()) with check (public.is_admin());
