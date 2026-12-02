/** Öğrencinin kendi kayıtları (RLS: yalnızca kendi satırları). */
import { useCallback, useEffect, useState } from "react";
import { addDays, generateSeasonPlan, istanbulDate, nextExamDate, seasonTasksBetween, suggestedWeeklyTarget, weekStart, type Level, type OnboardingProfile, type SeasonPlan } from "@cita/core";
import { supabase } from "./supabase";

export type PlanItem = {
  id: string;
  plan_date: string;
  title: string;
  planned_minutes: number | null;
  completed: boolean;
  actual_minutes: number | null;
  kind: string | null;
  sort_order: number;
  subject_id: string | null;
};

export type OpenSession = { id: string; started_at: string; plan_item_id: string | null };

export function useWeek(start: string) {
  const [items, setItems] = useState<PlanItem[]>([]);
  const [open, setOpen] = useState<OpenSession | null>(null);
  const [minutes, setMinutes] = useState(0);
  const [target, setTarget] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    const end = addDays(start, 6);
    const [pi, os, mins, tg] = await Promise.all([
      supabase
        .from("study_plan_items")
        .select("id, plan_date, title, planned_minutes, completed, actual_minutes, kind, sort_order, subject_id")
        .gte("plan_date", start)
        .lte("plan_date", end)
        .order("plan_date")
        .order("sort_order"),
      supabase.from("study_sessions").select("id, started_at, plan_item_id").is("ended_at", null).maybeSingle(),
      supabase.from("cita_study_minutes").select("minutes").gte("day", start).lte("day", end),
      supabase.from("weekly_targets").select("target_minutes").eq("week_start", start).maybeSingle(),
    ]);
    if (pi.error) setError(pi.error.message);
    setItems((pi.data as PlanItem[]) ?? []);
    setOpen((os.data as OpenSession) ?? null);
    setMinutes(((mins.data as { minutes: number }[]) ?? []).reduce((s, r) => s + (r.minutes ?? 0), 0));
    setTarget((tg.data as { target_minutes: number } | null)?.target_minutes ?? null);
    setLoading(false);
  }, [start]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { items, open, minutes, target, loading, error, reload };
}

export function thisWeek() {
  return weekStart(istanbulDate());
}

export async function toggleTask(item: PlanItem) {
  const { error } = await supabase.from("study_plan_items").update({ completed: !item.completed }).eq("id", item.id);
  if (error) throw new Error(error.message);
}

export async function startTimer(item: PlanItem | null) {
  const { error } = await supabase.from("study_sessions").insert({
    student_id: (await supabase.auth.getUser()).data.user?.id,
    subject_id: item?.subject_id ?? null,
    plan_item_id: item?.id ?? null,
  });
  if (error) throw new Error(error.code === "23505" ? "Zaten açık bir kronometren var." : error.message);
}

export async function stopTimer(sessionId: string, complete: boolean) {
  const { data, error } = await supabase.rpc("cita_stop_study_session", { p_session: sessionId, p_complete_task: complete });
  if (error) throw new Error(error.message);
  return data as { minutes: number };
}

export async function addStudyTime(minutes: number, date = istanbulDate()) {
  const user = (await supabase.auth.getUser()).data.user;
  const { error } = await supabase.from("study_time_entries").insert({ student_id: user?.id, entry_date: date, minutes, source: "manual" });
  if (error) throw new Error(error.message);
}

// ---------------------------------------------------------------------------
// Haftalık program: ücretsizde yalnızca ilk hafta; ücretli paketlerde her hafta
// yeni program (sunucu cita_add_week ile doğrular, ücretsizi reddeder).
// ---------------------------------------------------------------------------

/** İlk programın başladığı gün (onboarding). Yoksa null. */
export async function firstPlanDate(): Promise<string | null> {
  const { data } = await supabase.from("plan_imports").select("start_date").order("created_at").limit(1).maybeSingle();
  return (data as { start_date: string } | null)?.start_date ?? null;
}

/** Kayıtlı profilden program girdisi. */
async function planProfile(): Promise<OnboardingProfile> {
  const { data: p, error } = await supabase
    .from("profiles")
    .select("track, yks_field, yks_focus, goal_text, level, weak_subjects, availability")
    .single();
  if (error || !p) throw new Error("Profil okunamadı.");
  return {
    track: p.track,
    field: p.yks_field,
    focus: p.yks_focus,
    goal: p.goal_text ?? "",
    level: (p.level ?? "orta") as Level,
    weakSubjects: p.weak_subjects ?? [],
    availability: p.availability ?? [60, 60, 60, 60, 60, 120, 0],
  };
}

export type PlanInputs = { profile: OnboardingProfile; season_start: string; exam_date: string };

/** Tanışmada kaydedilen program girdileri (dönem planı için). */
export async function loadPlanInputs(): Promise<PlanInputs | null> {
  const { data } = await supabase.from("plan_inputs").select("profile, season_start, exam_date").maybeSingle();
  return (data as PlanInputs | null) ?? null;
}

/** Sınava kadar dönem planı; girdiler yoksa profilden ve bir sonraki sınav gününden. */
export async function loadSeason(): Promise<SeasonPlan> {
  const inputs = await loadPlanInputs();
  if (inputs) return generateSeasonPlan(inputs.profile, inputs.season_start, inputs.exam_date);
  const profile = await planProfile();
  const start = (await firstPlanDate()) ?? istanbulDate();
  return generateSeasonPlan(profile, start, nextExamDate(profile.track, start));
}

export async function addWeek(start: string): Promise<{ status: string; task_count: number }> {
  const season = await loadSeason();
  const tasks = seasonTasksBetween(season, start, addDays(start, 6));
  if (!tasks.length) throw new Error("Bu hafta sınav döneminin dışında.");
  const { data, error } = await supabase.rpc("cita_add_week", {
    p_start: start,
    p_tasks: tasks.map((t) => ({ date: t.date, subject: t.subject, kind: t.kind, title: t.title, minutes: t.minutes })),
    p_target_minutes: Math.max(30, suggestedWeeklyTarget(tasks.reduce((x, t) => x + t.minutes, 0))),
  });
  if (error) throw new Error(error.message.includes("free_week_only") ? "Ücretsiz pakette yalnızca ilk haftanın programı var." : "Program oluşturulamadı, tekrar dene.");
  return data as { status: string; task_count: number };
}
