/**
 * StoreKit 2 köprüsü (iOS, expo-iap).
 *
 * Akış:
 * 1. Satın alma: requestPurchase(sku, appAccountToken = niyet kimliği). Sonuç her zaman
 *    TEK bir global dinleyiciden gelir (purchaseUpdatedListener) — uygulama açılışında
 *    bitmemiş işlemler ve yenilemeler de aynı yoldan geçer.
 * 2. Doğrulama: işlemin Apple imzalı JWS'i (purchaseToken) sunucuya gönderilir
 *    (/api/cita/billing/verify). Sunucu Apple imzasını doğrulayıp aboneliği yazar.
 * 3. Bitirme: yalnızca sunucu onayladıktan sonra finishTransaction. Onaylanmayan işlem
 *    bitirilmez; StoreKit onu bir sonraki açılışta yeniden verir (para kaybolmaz).
 *
 * Expo Go'da ve native modül yoksa mağaza "kullanılamaz" sayılır.
 */
import { api, ApiError } from "./api";
import type { StoreOutcome } from "./store";
export type { StoreOutcome } from "./store";

type Iap = typeof import("expo-iap");
type Purchase = import("expo-iap").Purchase;
type PurchaseError = Parameters<Parameters<Iap["purchaseErrorListener"]>[0]>[0];
type VerifyResult = { result: { ok: boolean; code?: string; status?: string; tier?: string; replayed?: boolean } };

type Waiter = { intentId: string; resolve: (o: StoreOutcome) => void; reject: (e: unknown) => void };

/** Otomatik yenilenen abonelikler; diğerleri (ör. cita_plus_sinav, yenilenmeyen) "in-app" olarak istenir. */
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
      console.warn("[cita-store] StoreKit kullanılamıyor", e);
      iapPromise = null; // bir sonraki denemede yeniden dene
      return null;
    }
  })());
}

/** Sunucuda doğrula; onaylanırsa işlemi bitir. Dönüş: sunucu sonucu (onaylanmadıysa hata fırlatır). */
async function verifyAndFinish(iap: Iap, p: Purchase, intentId: string | null, restore: boolean) {
  const jws = p.purchaseToken;
  if (!jws) throw new Error("İşlem bilgisi alınamadı.");
  const r = await api<VerifyResult>("/api/cita/billing/verify", {
    body: { platform: "ios", signedTransaction: jws, intentId: intentId ?? undefined, restore },
  });
  if (!r.result.ok) throw new ApiError(409, r.result.code ?? "not_applied", "Satın alma hesabına bağlanamadı. Destek ekibine yaz.");
  await iap.finishTransaction({ purchase: p, isConsumable: false });
  listeners.forEach((fn) => fn());
  return r.result;
}

async function onPurchase(iap: Iap, p: Purchase) {
  const w = waiters.get(p.productId);
  if (p.purchaseState === "pending") {
    // "Satın almak için sor" (Aile Paylaşımı) ya da banka onayı bekleniyor.
    if (w) { waiters.delete(p.productId); w.resolve({ kind: "pending" }); }
    return;
  }
  const key = p.id || p.purchaseToken || p.productId;
  if (inFlight.has(key)) return;
  inFlight.add(key);
  try {
    const res = await verifyAndFinish(iap, p, w?.intentId ?? null, false);
    if (w) { waiters.delete(p.productId); w.resolve({ kind: "verified", status: res.status ?? "active", tier: res.tier ?? "" }); }
  } catch (e) {
    if (w) { waiters.delete(p.productId); w.reject(e); }
    else console.warn("[cita-store] arka plan işlemi doğrulanamadı", e);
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

/** App Store'daki yerel fiyat (ör. "₺499,99"). Alınamazsa null. */
export async function storePrice(sku: string): Promise<string | null> {
  const iap = await loadIap();
  if (!iap) return null;
  try {
    const list = (await iap.fetchProducts({ skus: [sku], type: kindOf(sku) })) ?? [];
    const p = list.find((x) => x.id === sku);
    return p?.displayPrice ?? null;
  } catch {
    return null;
  }
}

export async function storePurchase(sku: string, intentId: string): Promise<StoreOutcome> {
  const iap = await loadIap();
  if (!iap) throw new Error("store_unavailable");
  if (waiters.has(sku)) throw new Error("Bu satın alma zaten sürüyor.");
  return new Promise<StoreOutcome>((resolve, reject) => {
    waiters.set(sku, { intentId, resolve, reject });
    iap
      .requestPurchase(
        kindOf(sku) === "subs"
          ? { type: "subs", request: { apple: { sku, appAccountToken: intentId } } }
          : { type: "in-app", request: { apple: { sku, appAccountToken: intentId } } }
      )
      .catch((e: unknown) => {
        if (waiters.get(sku)?.intentId !== intentId) return;
        waiters.delete(sku);
        const code = (e as { code?: string })?.code;
        if (code === "user-cancelled") resolve({ kind: "cancelled" });
        else reject(e);
      });
  });
}

/** Apple hesabındaki abonelikleri eşitle ve sunucuya doğrulat. */
export async function storeRestore(): Promise<{ restored: number; failed: number }> {
  const iap = await loadIap();
  if (!iap) throw new Error("store_unavailable");
  await iap.restorePurchases();
  const purchases = (await iap.getAvailablePurchases({ onlyIncludeActiveItemsIOS: true })) ?? [];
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

/**
 * Oturum açıkken çağrılır: StoreKit bağlantısını kurar; bitmemiş işlemler ve
 * yenilemeler global dinleyiciye düşer, doğrulanınca onChange tetiklenir.
 */
export function startStoreSync(onChange: () => void): () => void {
  listeners.add(onChange);
  void loadIap();
  return () => listeners.delete(onChange);
}
