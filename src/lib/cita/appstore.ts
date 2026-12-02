/**
 * App Store (StoreKit 2) doğrulaması ve abonelik kaydı — sunucu, servis rolü.
 *
 * - İmza: Apple'ın JWS imzası, Apple Root CA - G3'e kadar sertifika zinciriyle doğrulanır
 *   (@apple/app-store-server-library SignedDataVerifier). Doğrulanmayan hiçbir veri erişim vermez.
 * - Ortam: Önce Production, olmazsa Sandbox denenir. App Review, canlı derlemede Sandbox
 *   satın alma yapar; bu yüzden ikisi de kabul edilir. Production için APPLE_APP_ID gerekir.
 * - Eşleme: Satın almada niyet kimliği (intentId) StoreKit'e appAccountToken olarak verilir;
 *   işlem bu sayede doğru öğrenciye bağlanır. Abonelik anahtarı: (app_store, originalTransactionId).
 * - Idempotency: billing_events (provider='app_store', event_id = transactionId / notificationUUID).
 */
import "server-only";
import {
  Environment, SignedDataVerifier, type JWSRenewalInfoDecodedPayload, type JWSTransactionDecodedPayload,
  type ResponseBodyV2DecodedPayload,
} from "@apple/app-store-server-library";
import { appleSubscriptionState, STORE_PRODUCTS, type AppleRenewal } from "@cita/core";
import { APPLE_ROOT_CA_G3_B64 } from "./certs/appleRoot";
import { HttpError, serviceClient } from "./server";

const BUNDLE_ID = process.env.APPLE_BUNDLE_ID || "com.coachreachai.cita";
const APP_ID = process.env.APPLE_APP_ID ? Number(process.env.APPLE_APP_ID) : undefined;

let roots: Buffer[] | null = null;
function rootCerts(): Buffer[] {
  return (roots ??= [Buffer.from(APPLE_ROOT_CA_G3_B64, "base64")]);
}

const verifiers = new Map<Environment, SignedDataVerifier>();
function verifier(env: Environment): SignedDataVerifier {
  let v = verifiers.get(env);
  if (!v) {
    v = new SignedDataVerifier(rootCerts(), true, env, BUNDLE_ID, env === Environment.PRODUCTION ? APP_ID : undefined);
    verifiers.set(env, v);
  }
  return v;
}
const envs = () => (APP_ID ? [Environment.PRODUCTION, Environment.SANDBOX] : [Environment.SANDBOX]);

async function tryEnvs<T>(fn: (v: SignedDataVerifier) => Promise<T>): Promise<T> {
  let last: unknown;
  for (const e of envs()) {
    try {
      return await fn(verifier(e));
    } catch (err) {
      last = err;
    }
  }
  console.error("[cita-appstore] doğrulama başarısız", last);
  throw new HttpError(400, "invalid_signature", "Satın alma doğrulanamadı.");
}

export const verifyTransaction = (jws: string) => tryEnvs((v) => v.verifyAndDecodeTransaction(jws));
export const verifyRenewal = (jws: string) => tryEnvs((v) => v.verifyAndDecodeRenewalInfo(jws));
export const verifyNotification = (jws: string) => tryEnvs((v) => v.verifyAndDecodeNotification(jws));

/**
 * Doğrulanmış işlemi Çita aboneliğine yansıt.
 * requesterId verilirse (uygulamadan gelen doğrulama/geri yükleme) işlem yalnızca bu kişinin
 * (öğrenci ya da ödeyen veli) aboneliğine yazılabilir; başkasının satın alması reddedilir.
 */
export async function applyAppleTransaction(input: {
  tx: JWSTransactionDecodedPayload;
  renewal?: JWSRenewalInfoDecodedPayload | null;
  eventId: string;
  eventType: string;
  requesterId?: string;
  intentId?: string | null;
  now?: number;
}): Promise<Record<string, unknown>> {
  const { tx } = input;
  const svc = serviceClient();
  const now = input.now ?? Date.now();
  if (tx.bundleId && tx.bundleId !== BUNDLE_ID) throw new HttpError(400, "bundle", "Uygulama kimliği eşleşmiyor.");
  const tier = tx.productId ? STORE_PRODUCTS[tx.productId] : undefined;
  if (!tier || !tx.originalTransactionId || !tx.transactionId) return { ok: false, code: "unknown_product" };

  // Öğrenci: önce mevcut abonelik (yenilemeler), yoksa appAccountToken → satın alma niyeti.
  const { data: existing } = await svc
    .from("subscriptions").select("id, student_id, payer_id, intent_id")
    .eq("provider", "app_store").eq("original_transaction_id", tx.originalTransactionId).maybeSingle();
  const intentId = existing?.intent_id ?? tx.appAccountToken ?? input.intentId ?? null;
  if (input.intentId && tx.appAccountToken && tx.appAccountToken.toLowerCase() !== input.intentId.toLowerCase() && !existing) {
    throw new HttpError(409, "intent_mismatch", "Bu satın alma başka bir işleme ait.");
  }
  const { data: intent } = intentId ? await svc.from("purchase_intents").select("*").eq("id", intentId).maybeSingle() : { data: null };
  const studentId: string | undefined = existing?.student_id ?? intent?.student_id;
  const payerId: string | undefined = existing?.payer_id ?? intent?.payer_id;
  if (!studentId || !payerId) return { ok: false, code: "unlinked_transaction" };
  if (input.requesterId && input.requesterId !== studentId && input.requesterId !== payerId) {
    throw new HttpError(403, "not_owner", "Bu satın alma başka bir Çita hesabına bağlı.");
  }

  // Idempotency
  const ev = await svc.from("billing_events").insert({
    provider: "app_store", event_id: input.eventId, intent_id: intent?.id ?? null, student_id: studentId, type: input.eventType,
    payload: { productId: tx.productId, originalTransactionId: tx.originalTransactionId, transactionId: tx.transactionId, environment: tx.environment },
  }).select("id").single();
  if (ev.error) {
    if (ev.error.code === "23505") {
      const prev = await svc.from("billing_events").select("result").eq("provider", "app_store").eq("event_id", input.eventId).single();
      return { ...(prev.data?.result ?? {}), replayed: true };
    }
    throw new HttpError(500, "db", ev.error.message);
  }

  const renewal: AppleRenewal | null = input.renewal
    ? { autoRenewStatus: input.renewal.autoRenewStatus ?? null, gracePeriodExpiresDate: input.renewal.gracePeriodExpiresDate ?? null, isInBillingRetryPeriod: input.renewal.isInBillingRetryPeriod ?? null }
    : null;
  const st = appleSubscriptionState(
    { productId: tx.productId!, originalTransactionId: tx.originalTransactionId, transactionId: tx.transactionId, expiresDate: tx.expiresDate, revocationDate: tx.revocationDate, appAccountToken: tx.appAccountToken },
    renewal,
    now
  );

  // Aynı öğrencide tek yenilenen abonelik: yeni App Store aboneliği yenilenecekse diğerlerinin yenilemesi durur.
  if (st.willRenew) {
    await svc.from("subscriptions").update({ will_renew: false })
      .eq("student_id", studentId).eq("will_renew", true).neq("original_transaction_id", tx.originalTransactionId);
  }
  const row = {
    student_id: studentId, payer_id: payerId, tier, status: st.status, provider: "app_store", product_id: tx.productId,
    original_transaction_id: tx.originalTransactionId, expires_at: st.expiresAt, grace_expires_at: st.graceExpiresAt,
    will_renew: st.willRenew, is_trial: false, intent_id: intent?.id ?? null, updated_at: new Date(now).toISOString(),
  };
  const up = await svc.from("subscriptions").upsert(row, { onConflict: "provider,original_transaction_id" }).select("id, status, expires_at").single();
  if (up.error) throw new HttpError(500, "subscription", up.error.message);
  if (intent && intent.status === "pending") await svc.from("purchase_intents").update({ status: "completed" }).eq("id", intent.id);
  if (tier === "bire_bir" && (st.status === "active" || st.status === "canceled")) {
    await svc.from("coach_assignment_requests").upsert({ student_id: studentId, status: "waiting" }, { onConflict: "student_id", ignoreDuplicates: true });
  }
  const result = { ok: true, subscriptionId: up.data.id, status: up.data.status, expiresAt: up.data.expires_at, tier };
  await svc.from("billing_events").update({ result }).eq("id", ev.data.id);
  return result;
}

/** Apple bildirimini işle (yenileme, iptal, fatura sorunu, iade...). Bilinmeyen/ilgisiz türler 200 ile geçilir. */
export async function handleAppleNotification(signedPayload: string): Promise<Record<string, unknown>> {
  const n: ResponseBodyV2DecodedPayload = await verifyNotification(signedPayload);
  const data = n.data;
  if (!data?.signedTransactionInfo) return { ok: true, ignored: n.notificationType ?? "unknown" };
  const tx = await verifyTransaction(data.signedTransactionInfo);
  const renewal = data.signedRenewalInfo ? await verifyRenewal(data.signedRenewalInfo) : null;
  return applyAppleTransaction({ tx, renewal, eventId: n.notificationUUID ?? `${n.notificationType}-${tx.transactionId}`, eventType: `${n.notificationType}${n.subtype ? `/${n.subtype}` : ""}` });
}
