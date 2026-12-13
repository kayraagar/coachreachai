/**
 * Google Play satın alması → Çita abonelik durumu (saf mantık, sunucu ve testler ortak kullanır).
 *
 * Girdi, Google Play Developer API yanıtlarının sade hâlidir:
 * - Abonelik: purchases.subscriptionsv2.get (SubscriptionPurchaseV2)
 * - Tek seferlik ürün (sınava kadar paketi): purchases.products.get (ProductPurchase)
 * Google tarafındaki durum her zaman API'den okunur; istemcinin söylediğine güvenilmez.
 */
import { NON_RENEWING_ENDS, type SubState } from "./appstore.ts";

export type PlaySubscriptionV2 = {
  subscriptionState?: string | null;
  latestOrderId?: string | null;
  acknowledgementState?: string | null;
  externalAccountIdentifiers?: { obfuscatedExternalAccountId?: string | null } | null;
  lineItems?: { productId?: string | null; expiryTime?: string | null; autoRenewingPlan?: { autoRenewEnabled?: boolean | null } | null }[] | null;
};

export type PlayProductPurchase = {
  /** 0 = satın alındı, 1 = iptal/iade, 2 = beklemede */
  purchaseState?: number | null;
  /** 0 = onaylanmadı, 1 = onaylandı */
  acknowledgementState?: number | null;
  orderId?: string | null;
  obfuscatedExternalAccountId?: string | null;
};

const iso = (ms: number) => new Date(ms).toISOString();

/** Yenilemelerde sipariş numarası "GPA.x..0", "GPA.x..1" diye uzar; kök kısım aboneliğin kalıcı kimliğidir. */
export const playOriginalOrderId = (orderId: string) => orderId.split("..")[0];

/**
 * Kurallar (SubscriptionState):
 * - ACTIVE → active (yenileme kapalıysa canceled), CANCELED → canceled (dönem sonuna kadar erişim)
 * - IN_GRACE_PERIOD → grace (erişim sürer), ON_HOLD / PAUSED → billing_retry (erişim yok)
 * - EXPIRED / PENDING / bilinmeyen → expired (erişim yok)
 */
export function playSubscriptionState(sub: PlaySubscriptionV2, now: number): SubState & { productId: string | null } {
  const item = sub.lineItems?.[0];
  const productId = item?.productId ?? null;
  const expires = item?.expiryTime ? Date.parse(item.expiryTime) : now;
  const autoRenew = item?.autoRenewingPlan?.autoRenewEnabled ?? false;
  const base = { expiresAt: iso(expires), graceExpiresAt: null, productId };
  switch (sub.subscriptionState) {
    case "SUBSCRIPTION_STATE_ACTIVE":
      return { ...base, status: expires > now ? (autoRenew ? "active" : "canceled") : "expired", willRenew: autoRenew };
    case "SUBSCRIPTION_STATE_CANCELED":
      return { ...base, status: expires > now ? "canceled" : "expired", willRenew: false };
    case "SUBSCRIPTION_STATE_IN_GRACE_PERIOD":
      // Google ek süre bitişini expiryTime olarak verir.
      return { ...base, status: "grace", willRenew: autoRenew, graceExpiresAt: iso(expires) };
    case "SUBSCRIPTION_STATE_ON_HOLD":
    case "SUBSCRIPTION_STATE_PAUSED":
      return { ...base, status: "billing_retry", willRenew: autoRenew };
    default:
      return { ...base, status: "expired", willRenew: false };
  }
}

/** Tek seferlik ürün (yenilenmeyen paket). Bitiş NON_RENEWING_ENDS'ten gelir. */
export function playProductState(productId: string, p: PlayProductPurchase, now: number): SubState | null {
  const end = NON_RENEWING_ENDS[productId];
  if (!end) return null;
  const endMs = Date.parse(end);
  if (p.purchaseState === 1) return { status: "refunded", expiresAt: iso(Math.min(endMs, now)), willRenew: false, graceExpiresAt: null };
  if (p.purchaseState !== 0) return { status: "expired", expiresAt: iso(now), willRenew: false, graceExpiresAt: null }; // beklemede: erişim yok
  return { status: endMs > now ? "active" : "expired", expiresAt: iso(endMs), willRenew: false, graceExpiresAt: null };
}
