-- =============================================================================
-- 018 — Program girdileri (dönem planı için)
-- Tanışmada toplanan program girdilerinin tamamı (şu anki/hedef netler, çalışma
-- tarzı, seçilen eksik konular, müsaitlik vb.) ve dönemin başlangıcı + sınav günü.
-- Dönem planı @cita/core generateSeasonPlan ile bu girdilerden deterministik
-- üretilir; Çita+ sonraki haftaları buradan oluşturur.
-- =============================================================================

create table if not exists public.plan_inputs (
  student_id   uuid primary key references public.profiles(id) on delete cascade,
  profile      jsonb not null,
  season_start date not null,
  exam_date    date not null,
  updated_at   timestamptz not null default now(),
  check (exam_date > season_start),
  check (octet_length(profile::text) <= 60000)
);
alter table public.plan_inputs enable row level security;
drop policy if exists "plan_inputs_select" on public.plan_inputs;
create policy "plan_inputs_select" on public.plan_inputs for select
  using (student_id = auth.uid() or public.is_coach_of(student_id));
-- Yazma yalnızca RPC ile.

/*
  Öğrenci kendi program girdilerini kaydeder (tanışma sonrası ya da güncelleme).
  Sınav günü yalnızca gelecekte ve en fazla ~2 yıl sonrası olabilir.
*/
create or replace function public.cita_save_plan_inputs(p_profile jsonb, p_season_start date, p_exam_date date)
returns public.plan_inputs language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_row public.plan_inputs;
begin
  if v_uid is null then raise exception 'auth_required' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles where id = v_uid and role = 'student') then
    raise exception 'student_only' using errcode = '42501';
  end if;
  if jsonb_typeof(p_profile) <> 'object' or upper(coalesce(p_profile->>'track', '')) not in ('YKS', 'LGS') then
    raise exception 'invalid_profile';
  end if;
  if p_season_start is null or p_season_start < public.cita_today() - 14 or p_season_start > public.cita_today() + 14 then
    raise exception 'invalid_start';
  end if;
  if p_exam_date is null or p_exam_date <= p_season_start or p_exam_date > p_season_start + 800 then
    raise exception 'invalid_exam_date';
  end if;
  if jsonb_typeof(coalesce(p_profile->'weakTopics', '[]'::jsonb)) <> 'array'
     or jsonb_array_length(coalesce(p_profile->'weakTopics', '[]'::jsonb)) > 400 then
    raise exception 'invalid_topics';
  end if;

  insert into public.plan_inputs (student_id, profile, season_start, exam_date)
  values (v_uid, p_profile, p_season_start, p_exam_date)
  on conflict (student_id) do update set
    profile = excluded.profile, season_start = excluded.season_start, exam_date = excluded.exam_date, updated_at = now()
  returning * into v_row;
  return v_row;
end;
$$;
revoke all on function public.cita_save_plan_inputs(jsonb, date, date) from public, anon;
grant execute on function public.cita_save_plan_inputs(jsonb, date, date) to authenticated;
