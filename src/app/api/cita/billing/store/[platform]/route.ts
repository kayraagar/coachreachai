/**
 * Mağaza sunucu bildirimleri.
 * - ios: App Store Server Notifications v2. App Store Connect → Uygulama → App Information →
 *   App Store Server Notifications: Production ve Sandbox URL'si olarak
 *   https://<sunucu>/api/cita/billing/store/ios girilir (Version 2).
 *   Gövde { signedPayload } Apple imzasıyla doğrulanır; doğrulanmayan bildirim erişim vermez.
 * - android: Google Play Real-time developer notifications (Pub/Sub push aboneliği).
 *   Uç nokta: https://<sunucu>/api/cita/billing/store/android?token=<GOOGLE_RTDN_TOKEN>.
 *   Mesaj içeriğine güvenilmez: değişen satın alma Google Play Developer API'den yeniden okunur.
 */
import { handleAppleNotification } from "@/lib/cita/appstore";
import { handlePlayNotification } from "@/lib/cita/googleplay";
import { errorResponse, HttpError, json, readJson } from "@/lib/cita/server";

export async function POST(req: Request, ctx: RouteContext<"/api/cita/billing/store/[platform]">) {
  try {
    const { platform } = await ctx.params;
    if (platform === "android") {
      const secret = process.env.GOOGLE_RTDN_TOKEN;
      if (!secret || new URL(req.url).searchParams.get("token") !== secret) throw new HttpError(401, "unauthorized", "Geçersiz bildirim.");
      const result = await handlePlayNotification(await readJson<{ message?: { data?: string; messageId?: string } }>(req));
      return json({ ok: true, result });
    }
    if (platform !== "ios") return json({ error: "Bilinmeyen mağaza.", code: "not_found" }, 404);
    const body = await readJson<{ signedPayload?: string }>(req);
    if (!body.signedPayload || body.signedPayload.length > 100_000) throw new HttpError(400, "payload", "signedPayload gerekli.");
    const result = await handleAppleNotification(body.signedPayload);
    return json({ ok: true, result });
  } catch (e) {
    return errorResponse(e);
  }
}
