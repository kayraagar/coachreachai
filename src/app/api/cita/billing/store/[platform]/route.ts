/**
 * Mağaza sunucu bildirimleri.
 * - ios: App Store Server Notifications v2. App Store Connect → Uygulama → App Information →
 *   App Store Server Notifications: Production ve Sandbox URL'si olarak
 *   https://<sunucu>/api/cita/billing/store/ios girilir (Version 2).
 *   Gövde { signedPayload } Apple imzasıyla doğrulanır; doğrulanmayan bildirim erişim vermez.
 * - android: Google Play RTDN henüz yapılandırılmadı (501).
 */
import { handleAppleNotification } from "@/lib/cita/appstore";
import { errorResponse, HttpError, json, readJson } from "@/lib/cita/server";

export async function POST(req: Request, ctx: RouteContext<"/api/cita/billing/store/[platform]">) {
  try {
    const { platform } = await ctx.params;
    if (platform !== "ios") return json({ error: "Bu mağaza bildirimi henüz yapılandırılmadı.", code: "not_implemented" }, 501);
    const body = await readJson<{ signedPayload?: string }>(req);
    if (!body.signedPayload || body.signedPayload.length > 100_000) throw new HttpError(400, "payload", "signedPayload gerekli.");
    const result = await handleAppleNotification(body.signedPayload);
    return json({ ok: true, result });
  } catch (e) {
    return errorResponse(e);
  }
}
