import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/Reveal";
import { ActionForm } from "@/components/cita/ActionForm";
import { assignCoach, updateCoachingRequest } from "@/lib/actions/cita-admin";

const TIER: Record<string, string> = { free: "Ücretsiz", plus: "Çita+", bire_bir: "Bire Bir" };

const REQUEST_STATUS: Record<string, string> = { new: "Yeni", contacted: "İletişime geçildi", matched: "Koçla eşleşti", closed: "Kapandı" };
const CONTACT: Record<string, string> = { telefon: "Telefon", whatsapp: "WhatsApp", "e-posta": "E-posta" };

type CoachingRequest = {
  id: string; full_name: string; phone: string; contact_pref: string; contact_time: string | null; track: string | null;
  grade: string | null; goal: string | null; notes: string | null; status: string; created_at: string;
  profiles: { email: string } | null;
};

type Row = {
  student_id: string; full_name: string; email: string; track: string; tier: string;
  coach_id: string | null; coach_name: string | null; request_status: string | null; requested_at: string | null;
};

export default async function AdminAssignPage() {
  const supabase = await createClient();
  const [{ data: students }, { data: coaches }, { data: requestData }] = await Promise.all([
    supabase.rpc("cita_admin_students"),
    supabase.from("profiles").select("id, full_name, email").eq("role", "coach").order("full_name"),
    supabase
      .from("coaching_requests")
      .select("id, full_name, phone, contact_pref, contact_time, track, grade, goal, notes, status, created_at, profiles(email)")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);
  const requests = (requestData ?? []) as unknown as CoachingRequest[];
  const openRequests = requests.filter((r) => r.status === "new" || r.status === "contacted");
  const rows = (students ?? []) as Row[];
  const waiting = rows.filter((r) => r.request_status === "waiting");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Koç atama" subtitle={`${openRequests.length} açık koçluk talebi · ${waiting.length} Bire Bir öğrencisi koç bekliyor · ${rows.length} öğrenci`} />

      <div className="card overflow-x-auto">
        <h2 className="font-semibold mb-3">Bire Bir koçluk talepleri</h2>
        {requests.length === 0 ? (
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>Henüz talep yok. Öğrenciler uygulamadaki &apos;Çita Bire Bir&apos; formundan başvurduğunda burada görünür.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left" style={{ color: "var(--text-muted)" }}>
                <th className="py-2">Öğrenci</th><th>İletişim</th><th>Hedef / not</th><th>Tarih</th><th>Durum</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((q) => (
                <tr key={q.id} className="border-t align-top" style={{ borderColor: "var(--border-hairline)" }}>
                  <td className="py-2">
                    <div className="font-medium">{q.full_name}</div>
                    <div style={{ color: "var(--text-muted)" }}>{q.profiles?.email ?? "—"}</div>
                    <div style={{ color: "var(--text-muted)" }}>{[q.track, q.grade].filter(Boolean).join(" · ")}</div>
                  </td>
                  <td>
                    <div>{q.phone}</div>
                    <div style={{ color: "var(--text-muted)" }}>{CONTACT[q.contact_pref] ?? q.contact_pref}{q.contact_time ? ` · ${q.contact_time}` : ""}</div>
                  </td>
                  <td style={{ maxWidth: 280 }}>
                    {q.goal ? <div>{q.goal}</div> : null}
                    {q.notes ? <div style={{ color: "var(--text-muted)" }}>{q.notes}</div> : null}
                  </td>
                  <td>{q.created_at.slice(0, 16).replace("T", " ")}</td>
                  <td>
                    <ActionForm action={updateCoachingRequest} okText="Kaydedildi" className="flex items-center gap-2">
                      <input type="hidden" name="id" value={q.id} />
                      <select name="status" defaultValue={q.status} className="field">
                        {Object.entries(REQUEST_STATUS).map(([k, v]) => (
                          <option key={k} value={k}>{v}</option>
                        ))}
                      </select>
                      <button className="btn btn-primary" type="submit">Kaydet</button>
                    </ActionForm>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left" style={{ color: "var(--text-muted)" }}>
              <th className="py-2">Öğrenci</th><th>Sınav</th><th>Paket</th><th>Durum</th><th>Koç</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.student_id} className="border-t" style={{ borderColor: "var(--border-hairline)" }}>
                <td className="py-2">
                  <div className="font-medium">{r.full_name || "—"}</div>
                  <div style={{ color: "var(--text-muted)" }}>{r.email}</div>
                </td>
                <td>{r.track}</td>
                <td>
                  <span className={r.tier === "bire_bir" ? "chip chip-accent" : "chip"}>{TIER[r.tier] ?? r.tier}</span>
                </td>
                <td>
                  {r.request_status === "waiting" ? (
                    <span className="chip chip-warn">Koç bekliyor{r.requested_at ? ` · ${r.requested_at.slice(0, 10)}` : ""}</span>
                  ) : r.coach_id ? (
                    <span className="chip chip-good">Atandı</span>
                  ) : (
                    <span className="chip">—</span>
                  )}
                </td>
                <td>
                  <ActionForm action={assignCoach} okText="Kaydedildi" className="flex items-center gap-2">
                    <input type="hidden" name="student_id" value={r.student_id} />
                    <select name="coach_id" defaultValue={r.coach_id ?? ""} className="field">
                      <option value="">Koç yok</option>
                      {(coaches ?? []).map((c) => (
                        <option key={c.id} value={c.id}>{c.full_name || c.email}</option>
                      ))}
                    </select>
                    <button className="btn btn-primary" type="submit">Ata</button>
                  </ActionForm>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm" style={{ color: "var(--text-muted)" }}>
        Atanan koç, öğrenciyi mevcut koç panelinde (Öğrencilerim) görür ve öğrencinin program önerilerini &apos;Onaylar&apos; kuyruğundan yönetir.
      </p>
    </div>
  );
}
