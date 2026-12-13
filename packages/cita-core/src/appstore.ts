/**
 * App Store aboneliği → Çita abonelik durumu (saf mantık, sunucu ve testler ortak kullanır).
 *
 * Girdi, Apple'ın imzası doğrulanmış işlem (JWSTransaction) ve yenileme bilgisi
 * (JWSRenewalInfo) alanlarının sade hâlidir. Tarihler milisaniye (Apple biçimi).
 */

import { EXAM_PASS_ENDS_AT, EXAM_PASS_PRODUCT } from "./entitlements.ts";

export type AppleTx = {
  productId: string;
  originalTransactionId: string;
  transactionId: string;
  expiresDate?: number | null;
  revocationDate?: number | null;
  appAccountToken?: string | null;
};

export type AppleRenewal = {
  /** 1 = otomatik yenileme açık, 0 = kapalı (kullanıcı iptal etti). */
  autoRenewStatus?: number | null;
  /** Fatura sorunu varsa ek süre bitişi (ms). */
  gracePeriodExpiresDate?: number | null;
  isInBillingRetryPeriod?: boolean | null;
};

export type SubState = {
  status: "active" | "canceled" | "grace" | "billing_retry" | "expired" | "refunded";
  expiresAt: string;
  willRenew: boolean;
  graceExpiresAt: string | null;
};

const iso = (ms: number) => new Date(ms).toISOString();

/**
 * Yenilenmeyen (non-renewing) ürünler ve erişim bitişleri. Apple bu ürünlerde expiresDate
 * göndermez; bitişi uygulama belirler. "Sınava kadar Çita+" bu sezonun sınavlarına kadar açık.
 */
export const NON_RENEWING_ENDS: Record<string, string> = {
  [EXAM_PASS_PRODUCT]: EXAM_PASS_ENDS_AT,
};

/**
 * Durum kuralları:
 * - İade/iptal edilmiş (revocationDate) → refunded, yenileme yok.
 * - Fatura sorunu, ek süre içinde → grace (erişim sürer); ek süresiz yeniden deneme → billing_retry (erişim yok).
 * - Süresi dolmamış: yenileme açık → active, kapalı → canceled (dönem sonuna kadar erişim).
 * - Süresi dolmuş → expired.
 */
export function appleSubscriptionState(tx: AppleTx, renewal: AppleRenewal | null, now: number): SubState {
  const fixedEnd = NON_RENEWING_ENDS[tx.productId];
  if (fixedEnd) {
    const end = Date.parse(fixedEnd);
    if (tx.revocationDate) return { status: "refunded", expiresAt: iso(Math.min(end, tx.revocationDate)), willRenew: false, graceExpiresAt: null };
    return { status: end > now ? "active" : "expired", expiresAt: iso(end), willRenew: false, graceExpiresAt: null };
  }
  const expires = tx.expiresDate ?? now;
  const autoRenew = renewal?.autoRenewStatus == null ? true : renewal.autoRenewStatus === 1;
  if (tx.revocationDate) return { status: "refunded", expiresAt: iso(Math.min(expires, tx.revocationDate)), willRenew: false, graceExpiresAt: null };
  if (renewal?.gracePeriodExpiresDate && renewal.gracePeriodExpiresDate > now && expires <= now) {
    return { status: "grace", expiresAt: iso(expires), willRenew: autoRenew, graceExpiresAt: iso(renewal.gracePeriodExpiresDate) };
  }
  if (expires > now) return { status: autoRenew ? "active" : "canceled", expiresAt: iso(expires), willRenew: autoRenew, graceExpiresAt: null };
  if (renewal?.isInBillingRetryPeriod) return { status: "billing_retry", expiresAt: iso(expires), willRenew: autoRenew, graceExpiresAt: null };
  return { status: "expired", expiresAt: iso(expires), willRenew: false, graceExpiresAt: null };
}

/** Uygulamada tanımlı abonelik ürünleri (App Store Connect ürün kimlikleriyle aynı). */
export const STORE_PRODUCTS: Record<string, "plus" | "bire_bir"> = {
  cita_plus_monthly: "plus",
  [EXAM_PASS_PRODUCT]: "plus",
  cita_birebir_monthly: "bire_bir",
};
