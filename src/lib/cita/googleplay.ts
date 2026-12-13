/**
 * Google Play satın alma doğrulaması ve abonelik kaydı (sunucu, servis rolü).
 *
 * - Kimlik: Play Console'a bağlanmış Google Cloud servis hesabı. Anahtar JSON'u
 *   GOOGLE_PLAY_SERVICE_ACCOUNT_JSON ortam değişkeninde (ham JSON ya da base64). Yoksa Android satın alma kapalıdır.
 * - Doğruluk kaynağı: Google Play Developer API (androidpublisher v3). İstemcinin ya da RTDN mesajının
 *   içeriğine güvenilmez; her olayda satın alma durumu API'den yeniden okunur.
 * - Eşleme: satın almada niyet kimliği (intentId) Play Billing'e obfuscatedAccountId olarak verilir.
 *   Abonelik anahtarı: (play_store, sipariş numarasının kökü).
 * - Onay (acknowledge): Google 3 gün içinde onaylanmayan satın almayı iade eder; doğrulama başarılıysa onaylanır.
 * - Idempotency: billing_events (provider='play_store', event_id).
 *
 * Not: Abonelik yazma mantığı applyAppleTransaction ile aynı kuralları izler (bkz. appstore.ts);
 * canlı iOS yolunu değiştirmemek için bilerek ayrı tutuldu.
 */
import "server-only";
import { createSign } from "node:crypto";
import {
  NON_RENEWING_ENDS, playOriginalOrderId, playProductState, playSubscriptionState, STORE_PRODUCTS,
  type PlayProductPurchase, type PlaySubscriptionV2, type SubState,
} from "@cita/core";
import { HttpError, serviceClient } from "./server";

const PACKAGE = process.env.GOOGLE_PLAY_PACKAGE || "com.kayraagar.cita";
const API = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PACKAGE}/purchases`;

type ServiceAccount = { client_email: string; private_key: string; token_uri?: string };

function serviceAccount(): ServiceAccount | null {
  const raw = process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON;
  if (!raw) return null;
  try {
    const text = raw.trim().startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
    const sa = JSON.parse(text) as ServiceAccount;
    return sa.client_email && sa.private_key ? sa : null;
  } catch {
    return null;
  }
}

export const playConfigured = () => serviceAccount() !== null;

let cached: { token: string; exp: number } | null = null;
async function accessToken(): Promise<string> {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  const sa = serviceAccount();
  if (!sa) throw new HttpError(503, "play_not_configured", "Google Play satın alması bu sunucuda yapılandırılmadı.");
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const unsigned = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({
    iss: sa.client_email, scope: "https://www.googleapis.com/auth/androidpublisher",
    aud: sa.token_uri || "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600,
  })}`;
  const sig = createSign("RSA-SHA256").update(unsigned).sign(sa.private_key).toString("base64url");
  const res = await fetch(sa.token_uri || "https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${sig}` }),
  });
  if (!res.ok) {
    console.error("[cita-play] erişim anahtarı alınamadı", res.status);
    throw new HttpError(502, "play_auth", "Google Play'e bağlanılamadı.");
  }
  const j = (await res.json()) as { access_token: string; expires_in: number };
  cached = { token: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return j.access_token;
}

async function play<T>(path: string, method: "GET" | "POST" = "GET"): Promise<T> {
  const res = await fetch(`${API}${path}`, { method, headers: { authorization: `Bearer ${await accessToken()}`, "content-type": "application/json" }, body: method === "POST" ? "{}" : undefined });
  if (res.status === 404 || res.status === 410) throw new HttpError(400, "invalid_purchase", "Satın alma Google Play'de bulunamadı.");
  if (!res.ok) {
    console.error("[cita-play] API hatası", method, path.split("/tokens/")[0], res.status);
    throw new HttpError(502, "play_api", "Google Play doğrulaması yapılamadı.");
  }
  const text = await res.text();
  return (text ? JSON.parse(text) : {}) as T;
}

const isOneTime = (productId: string) => Boolean(NON_RENEWING_ENDS[productId]);

/**
 * Satın alma jetonunu Google'dan doğrula, Çita aboneliğine yaz, gerekirse onayla.
 * requesterId verilirse (uygulamadan gelen doğrulama) satın alma yalnızca bu kişinin
 * (öğrenci ya da ödeyen veli) aboneliğine yazılabilir.
 */
export async function applyPlayPurchase(input: {
  productId: string;
  purchaseToken: string;
  eventId: string;
  eventType: string;
  requesterId?: string;
  intentId?: string | null;
  now?: number;
}): Promise<Record<string, unknown>> {
  const { productId, purchaseToken } = input;
  const tier = STORE_PRODUCTS[productId];
  if (!tier) return { ok: false, code: "unknown_product" };
  const now = input.now ?? Date.now();
  const tokenPath = encodeURIComponent(purchaseToken);

  let st: SubState | null;
  let orderId: string | null;
  let accountToken: string | null;
  let acknowledged: boolean;
  if (isOneTime(productId)) {
    const p = await play<PlayProductPurchase>(`/products/${productId}/tokens/${tokenPath}`);
    st = playProductState(productId, p, now);
    orderId = p.orderId ?? null;
    accountToken = p.obfuscatedExternalAccountId ?? null;
    acknowledged = p.acknowledgementState === 1;
  } else {
    const s = await play<PlaySubscriptionV2>(`/subscriptionsv2/tokens/${tokenPath}`);
    const ps = playSubscriptionState(s, now);
    if (ps.productId && ps.productId !== productId) throw new HttpError(400, "product", "Ürün satın almayla eşleşmiyor.");
    st = ps;
    orderId = s.latestOrderId ?? null;
    accountToken = s.externalAccountIdentifiers?.obfuscatedExternalAccountId ?? null;
    acknowledged = s.acknowledgementState === "ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED";
  }
  if (!st || !orderId) return { ok: false, code: "pending_or_invalid" };
  const originalTx = playOriginalOrderId(orderId);

  const svc = serviceClient();
  const { data: existing } = await svc
    .from("subscriptions").select("id, student_id, payer_id, intent_id")
    .eq("provider", "play_store").eq("original_transaction_id", originalTx).maybeSingle();
  if (input.intentId && accountToken && accountToken.toLowerCase() !== input.intentId.toLowerCase() && !existing) {
    throw new HttpError(409, "intent_mismatch", "Bu satın alma başka bir işleme ait.");
  }
  const intentId = existing?.intent_id ?? accountToken ?? input.intentId ?? null;
  const { data: intent } = intentId ? await svc.from("purchase_intents").select("*").eq("id", intentId).maybeSingle() : { data: null };
  const studentId: string | undefined = existing?.student_id ?? intent?.student_id;
  const payerId: string | undefined = existing?.payer_id ?? intent?.payer_id;
  if (!studentId || !payerId) return { ok: false, code: "unlinked_transaction" };
  if (input.requesterId && input.requesterId !== studentId && input.requesterId !== payerId) {
    throw new HttpError(403, "not_owner", "Bu satın alma başka bir Çita hesabına bağlı.");
  }

  const ev = await svc.from("billing_events").insert({
    provider: "play_store", event_id: input.eventId, intent_id: intent?.id ?? null, student_id: studentId, type: input.eventType,
    payload: { productId, orderId, originalTransactionId: originalTx },
  }).select("id").single();
  if (ev.error) {
    if (ev.error.code === "23505") {
      const prev = await svc.from("billing_events").select("result").eq("provider", "play_store").eq("event_id", input.eventId).single();
      return { ...(prev.data?.result ?? {}), replayed: true };
    }
    throw new HttpError(500, "db", ev.error.message);
  }

  if (st.willRenew) {
    await svc.from("subscriptions").update({ will_renew: false })
      .eq("student_id", studentId).eq("will_renew", true).neq("original_transaction_id", originalTx);
  }
  const row = {
    student_id: studentId, payer_id: payerId, tier, status: st.status, provider: "play_store", product_id: productId,
    original_transaction_id: originalTx, expires_at: st.expiresAt, grace_expires_at: st.graceExpiresAt,
    will_renew: st.willRenew, is_trial: false, intent_id: intent?.id ?? null, updated_at: new Date(now).toISOString(),
  };
  const up = await svc.from("subscriptions").upsert(row, { onConflict: "provider,original_transaction_id" }).select("id, status, expires_at").single();
  if (up.error) throw new HttpError(500, "subscription", up.error.message);
  if (intent && intent.status === "pending") await svc.from("purchase_intents").update({ status: "completed" }).eq("id", intent.id);
  if (tier === "bire_bir" && (st.status === "active" || st.status === "canceled")) {
    await svc.from("coach_assignment_requests").upsert({ student_id: studentId, status: "waiting" }, { onConflict: "student_id", ignoreDuplicates: true });
  }

  // Erişim veren satın almayı onayla (aksi hâlde Google 3 gün sonra iade eder).
  if (!acknowledged && (st.status === "active" || st.status === "canceled")) {
    const ackPath = isOneTime(productId) ? `/products/${productId}/tokens/${tokenPath}:acknowledge` : `/subscriptions/${productId}/tokens/${tokenPath}:acknowledge`;
    await play(ackPath, "POST").catch((e) => console.error("[cita-play] onaylanamadı; bir sonraki olayda tekrar denenecek", e));
  }

  const result = { ok: true, subscriptionId: up.data.id, status: up.data.status, expiresAt: up.data.expires_at, tier };
  await svc.from("billing_events").update({ result }).eq("id", ev.data.id);
  return result;
}

/**
 * Google Play RTDN (Pub/Sub push) mesajını işle. Mesaj yalnızca hangi jetonun değiştiğini söyler;
 * durum her zaman API'den yeniden okunur.
 */
export async function handlePlayNotification(body: { message?: { data?: string; messageId?: string } }): Promise<Record<string, unknown>> {
  const data = body.message?.data;
  if (!data) return { ok: true, ignored: "empty" };
  let n: {
    packageName?: string;
    subscriptionNotification?: { purchaseToken?: string; subscriptionId?: string; notificationType?: number };
    oneTimeProductNotification?: { purchaseToken?: string; sku?: string; notificationType?: number };
    voidedPurchaseNotification?: { purchaseToken?: string; orderId?: string; productType?: number };
    testNotification?: unknown;
  };
  try {
    n = JSON.parse(Buffer.from(data, "base64").toString("utf8"));
  } catch {
    throw new HttpError(400, "payload", "Bildirim çözümlenemedi.");
  }
  if (n.packageName && n.packageName !== PACKAGE) return { ok: true, ignored: "package" };
  if (n.testNotification) return { ok: true, ignored: "test" };
  const id = body.message?.messageId ?? `${Date.now()}`;
  if (n.subscriptionNotification?.purchaseToken && n.subscriptionNotification.subscriptionId) {
    return applyPlayPurchase({
      productId: n.subscriptionNotification.subscriptionId, purchaseToken: n.subscriptionNotification.purchaseToken,
      eventId: `rtdn-${id}`, eventType: `subscription/${n.subscriptionNotification.notificationType ?? "?"}`,
    });
  }
  if (n.oneTimeProductNotification?.purchaseToken && n.oneTimeProductNotification.sku) {
    return applyPlayPurchase({
      productId: n.oneTimeProductNotification.sku, purchaseToken: n.oneTimeProductNotification.purchaseToken,
      eventId: `rtdn-${id}`, eventType: `one_time/${n.oneTimeProductNotification.notificationType ?? "?"}`,
    });
  }
  // İade/geri alma (voided): mesajda sipariş numarası var; o siparişe bağlı aboneliği kapat.
  if (n.voidedPurchaseNotification?.orderId) {
    const originalTx = playOriginalOrderId(n.voidedPurchaseNotification.orderId);
    const svc = serviceClient();
    const { data: sub } = await svc.from("subscriptions").select("id, student_id").eq("provider", "play_store").eq("original_transaction_id", originalTx).maybeSingle();
    if (!sub) return { ok: true, ignored: "voided_unknown_order" };
    const ev = await svc.from("billing_events").insert({
      provider: "play_store", event_id: `rtdn-${id}`, intent_id: null, student_id: sub.student_id, type: "voided", payload: { originalTransactionId: originalTx },
    }).select("id").single();
    if (ev.error?.code === "23505") return { ok: true, replayed: true };
    await svc.from("subscriptions").update({ status: "refunded", will_renew: false, updated_at: new Date().toISOString() }).eq("id", sub.id);
    return { ok: true, refunded: sub.id };
  }
  return { ok: true, ignored: "unknown" };
}
