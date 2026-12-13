/**
 * Google Play Billing köprüsü (Android, expo-iap). Akış iOS köprüsüyle aynıdır (bkz. store.ios.ts):
 * 1. Satın alma: requestPurchase(sku, obfuscatedAccountId = niyet kimliği). Sonuç tek global dinleyiciden gelir.
 * 2. Doğrulama: purchaseToken + productId sunucuya gönderilir (/api/cita/billing/verify, platform android).
 *    Sunucu durumu Google Play Developer API'den okur ve satın almayı onaylar (acknowledge).
 * 3. Bitirme: yalnızca sunucu onayladıktan sonra finishTransaction. Onaylanmayan satın alma
 *    bir sonraki açılışta tekrar gelir; Google 3 gün içinde onaylanmayanı iade eder.
 *
 * Abonelikler (aylık Çita+, Bire Bir) Play Console'da tek temel planlı abonelik; "sınava kadar"
 * paketi tek seferlik ürün (in-app). Abonelik satın alırken temel planın offerToken'ı gerekir.
 */
import { api, ApiError } from "./api";
import type { StoreOutcome } from "./store";
export type { StoreOutcome } from "./store";

type Iap = typeof import("expo-iap");
type Purchase = import("expo-iap").Purchase;
type PurchaseError = Parameters<Parameters<Iap["purchaseErrorListener"]>[0]>[0];
type VerifyResult = { result: { ok: boolean; code?: string; status?: string; tier?: string; replayed?: boolean } };
type Waiter = { intentId: string; resolve: (o: StoreOutcome) => void; reject: (e: unknown) => void };

const AUTO_RENEWING = new Set(["cita_plus_monthly", "cita_birebir_monthly"]);
const kindOf = (sku: string) => (AUTO_RENEWING.has(sku) ? "subs" : "in-app") as "subs" | "in-app";

let iapPromise: Promise<Iap | null> | null = null;
const waiters = new Map<string, Waiter>();
const listeners = new Set<() => void>();
const inFlight = new Set<string>();

function loadIap(): Promise<Iap | null> {
  return (iapPromise ??= (async () => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const iap: Iap = require("expo-iap");
      await iap.initConnection();
      iap.purchaseUpdatedListener((p) => void onPurchase(iap, p));
      iap.purchaseErrorListener((e) => onPurchaseError(e));
      return iap;
    } catch (e) {
      console.warn("[cita-store] Google Play Billing kullanılamıyor", e);
      iapPromise = null;
      return null;
    }
  })());
}

async function verifyAndFinish(iap: Iap, p: Purchase, intentId: string | null, restore: boolean) {
  if (!p.purchaseToken) throw new Error("İşlem bilgisi alınamadı.");
  const r = await api<VerifyResult>("/api/cita/billing/verify", {
    body: { platform: "android", productId: p.productId, purchaseToken: p.purchaseToken, intentId: intentId ?? undefined, restore },
  });
  if (!r.result.ok) throw new ApiError(409, r.result.code ?? "not_applied", "Satın alma hesabına bağlanamadı. Destek ekibine yaz.");
  // Sunucu zaten onayladı (acknowledge); burada yalnızca yerel kuyruğu temizliyoruz. Hiçbir ürün tüketilmez.
  await iap.finishTransaction({ purchase: p, isConsumable: false }).catch(() => undefined);
  listeners.forEach((fn) => fn());
  return r.result;
}

async function onPurchase(iap: Iap, p: Purchase) {
  const w = waiters.get(p.productId);
  if (p.purchaseState === "pending") {
    // Nakit/havale gibi bekleyen ödeme: tamamlanınca dinleyici tekrar tetiklenir.
    if (w) { waiters.delete(p.productId); w.resolve({ kind: "pending" }); }
    return;
  }
  const key = p.purchaseToken || p.id || p.productId;
  if (inFlight.has(key)) return;
  inFlight.add(key);
  try {
    const res = await verifyAndFinish(iap, p, w?.intentId ?? null, false);
    if (w) { waiters.delete(p.productId); w.resolve({ kind: "verified", status: res.status ?? "active", tier: res.tier ?? "" }); }
  } catch (e) {
    if (w) { waiters.delete(p.productId); w.reject(e); }
    else console.warn("[cita-store] arka plan satın alması doğrulanamadı", e);
  } finally {
    inFlight.delete(key);
  }
}

function onPurchaseError(e: PurchaseError) {
  const sku = e.productId ?? [...waiters.keys()][0];
  const w = sku ? waiters.get(sku) : undefined;
  if (!w || !sku) return;
  waiters.delete(sku);
  if (e.code === "user-cancelled") w.resolve({ kind: "cancelled" });
  else w.reject(new Error(e.message || "Satın alma tamamlanamadı."));
}

export const storeAvailable = async () => (await loadIap()) !== null;

async function product(iap: Iap, sku: string) {
  const list = (await iap.fetchProducts({ skus: [sku], type: kindOf(sku) })) ?? [];
  return list.find((x) => x.id === sku) ?? null;
}

/** Google Play'deki yerel fiyat (ör. "₺499,99"). Alınamazsa null. */
export async function storePrice(sku: string): Promise<string | null> {
  const iap = await loadIap();
  if (!iap) return null;
  try {
    const p = await product(iap, sku);
    if (!p) return null;
    if (kindOf(sku) === "subs") {
      const offers = (p as { subscriptionOffers?: { displayPrice?: string | null }[] | null }).subscriptionOffers ?? [];
      return offers[0]?.displayPrice ?? p.displayPrice ?? null;
    }
    return p.displayPrice ?? null;
  } catch {
    return null;
  }
}

export async function storePurchase(sku: string, intentId: string): Promise<StoreOutcome> {
  const iap = await loadIap();
  if (!iap) throw new Error("store_unavailable");
  if (waiters.has(sku)) throw new Error("Bu satın alma zaten sürüyor.");
  let offerToken: string | null = null;
  if (kindOf(sku) === "subs") {
    const p = await product(iap, sku);
    const offers = (p as { subscriptionOffers?: { offerTokenAndroid?: string | null }[] | null } | null)?.subscriptionOffers ?? [];
    offerToken = offers.find((o) => o.offerTokenAndroid)?.offerTokenAndroid ?? null;
    if (!offerToken) throw new Error("Bu paket Google Play'de henüz satışta değil.");
  }
  return new Promise<StoreOutcome>((resolve, reject) => {
    waiters.set(sku, { intentId, resolve, reject });
    const req = offerToken
      ? iap.requestPurchase({ type: "subs", request: { google: { skus: [sku], obfuscatedAccountId: intentId, subscriptionOffers: [{ sku, offerToken }] } } })
      : iap.requestPurchase({ type: "in-app", request: { google: { skus: [sku], obfuscatedAccountId: intentId } } });
    req.catch((e: unknown) => {
      if (waiters.get(sku)?.intentId !== intentId) return;
      waiters.delete(sku);
      const code = (e as { code?: string })?.code;
      if (code === "user-cancelled") resolve({ kind: "cancelled" });
      else reject(e);
    });
  });
}

/** Google hesabındaki aktif satın almaları sunucuya doğrulat. */
export async function storeRestore(): Promise<{ restored: number; failed: number }> {
  const iap = await loadIap();
  if (!iap) throw new Error("store_unavailable");
  const purchases = (await iap.getAvailablePurchases()) ?? [];
  let restored = 0;
  let failed = 0;
  for (const p of purchases) {
    try {
      await verifyAndFinish(iap, p, null, true);
      restored++;
    } catch (e) {
      failed++;
      console.warn("[cita-store] geri yükleme doğrulanamadı", e);
    }
  }
  return { restored, failed };
}

export function startStoreSync(onChange: () => void): () => void {
  listeners.add(onChange);
  void loadIap();
  return () => listeners.delete(onChange);
}
