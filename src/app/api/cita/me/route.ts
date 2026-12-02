import { errorResponse, HttpError, json, requireUser, serviceClient } from "@/lib/cita/server";

/** Mobil uygulamanın bağlantı ve kimlik kontrolü: profil + sunucuda hesaplanan paket. */
export async function GET(req: Request) {
  try {
    const { db, user } = await requireUser(req);
    const [{ data: profile }, { data: tier }] = await Promise.all([
      db.from("profiles").select("id, role, full_name, track, coach_id, onboarded_at").eq("id", user.id).maybeSingle(),
      db.rpc("cita_my_tier"),
    ]);
    return json({ profile, tier: tier ?? "free", aiProvider: process.env.CITA_AI_PROVIDER ?? "test" });
  } catch (e) {
    return errorResponse(e);
  }
}

/**
 * Hesabı kalıcı olarak sil (App Store 5.1.1(v), KVKK md.7). Önce özel depodaki soru
 * fotoğrafları, sonra kimlik kaydı silinir; profil ve bağlı tüm kayıtlar veritabanında
 * ON DELETE CASCADE / SET NULL ile temizlenir (bkz. migration 012). App Store
 * aboneliği Apple'dadır; iptali kullanıcı Apple hesabından yapar (yanıtta hatırlatılır).
 */
export async function DELETE(req: Request) {
  try {
    const { user } = await requireUser(req);
    const body = (await req.json().catch(() => ({}))) as { confirm?: string };
    if (body.confirm !== "SIL") throw new HttpError(400, "confirm_required", "Silme onayı gerekli.");
    const svc = serviceClient();
    // Soru fotoğrafları (question-photos/<uid>/...) — sayfalı listeleyip sil.
    for (let guard = 0; guard < 50; guard++) {
      const { data: files, error } = await svc.storage.from("question-photos").list(user.id, { limit: 100 });
      if (error || !files?.length) break;
      await svc.storage.from("question-photos").remove(files.map((f) => `${user.id}/${f.name}`));
      if (files.length < 100) break;
    }
    const { error: delErr } = await svc.auth.admin.deleteUser(user.id);
    if (delErr) throw new HttpError(500, "delete_failed", "Hesap silinemedi, tekrar dene.");
    return json({ deleted: true, note: "App Store aboneliğin varsa Apple hesabından iptal etmeyi unutma; silme aboneliği durdurmaz." });
  } catch (e) {
    return errorResponse(e);
  }
}
