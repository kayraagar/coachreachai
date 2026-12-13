/**
 * Satın alma akışı. Sunucu önce bir niyet (intent) oluşturur ve onaydan ÖNCE
 * gösterilecek koşulları döner. TEST sağlayıcısında mağaza olayı test
 * uç noktasıyla taklit edilir (gerçek ödeme yok, ekranda "TEST" yazar).
 * Gerçek mağaza: niyet kimliği appAccountToken / obfuscatedAccountId olarak
 * StoreKit / Play Billing'e verilir (bkz. docs/CITA-STORE-RUNBOOK.md).
 */
import { Linking, Platform } from "react-native";
import { randomUUID } from "expo-crypto";
import { api } from "./api";
import { storePrice, storePurchase, storeRestore, type StoreOutcome } from "./store";

export type ProductId = "cita_plus_monthly" | "cita_plus_sinav" | "cita_birebir_monthly";
export type Intent = {
  intentId: string;
  provider: "test" | "store";
  product: ProductId;
  displayPrice: string | null;
  terms: string[];
  manageUrl: { ios: string; android: string };
};
export type BillingStatus = {
  tier: "free" | "plus" | "bire_bir";
  subscriptions: { id: string; tier: string; product_id?: string; status: string; expires_at: string; will_renew: boolean; is_trial: boolean; provider: string }[];
  trialEligible: boolean;
  coachRequest: { status: string; assigned_at: string | null } | null;
  provider: "test" | "store";
};

export const billingStatus = (studentId?: string) =>
  api<BillingStatus>(`/api/cita/billing${studentId ? `?studentId=${encodeURIComponent(studentId)}` : ""}`);

export const createIntent = (product: ProductId, opts: { trial?: boolean; studentId?: string } = {}) =>
  api<Intent>("/api/cita/billing", { body: { product, trial: Boolean(opts.trial), studentId: opts.studentId, platform: Platform.OS } });

export class StoreNotConfigured extends Error {}

export type PurchaseResult =
  | { kind: "test"; ok: boolean; code?: string }
  | StoreOutcome;

const STORE_OFF = "Mağaza satın alması bu cihazda kullanılamıyor. App Store ya da Google Play'den indirilen uygulamada tekrar dene.";
/** Mağaza köprüsü olan platformlar: iOS (StoreKit 2) ve Android (Play Billing). */
const NATIVE_STORE = Platform.OS === "ios" || Platform.OS === "android";

/** Onaydan sonra satın alma. Test sağlayıcısında olay idempotent bir eventId ile işlenir. */
export async function confirmPurchase(intent: Intent, trial: boolean): Promise<PurchaseResult> {
  if (intent.provider === "test") {
    const eventId = `evt-${randomUUID()}`;
    const r = await api<{ result: { ok: boolean; code?: string } }>("/api/cita/billing/test", {
      body: { intentId: intent.intentId, action: trial ? "start_trial" : "purchase", eventId },
    });
    return { kind: "test", ok: r.result.ok, code: r.result.code };
  }
  if (!NATIVE_STORE) throw new StoreNotConfigured(STORE_OFF);
  try {
    return await storePurchase(intent.product, intent.intentId);
  } catch (e) {
    if (e instanceof Error && e.message === "store_unavailable") throw new StoreNotConfigured(STORE_OFF);
    throw e;
  }
}

/** App Store'daki yerel fiyat (yalnızca gerçek mağazada). */
export const storeDisplayPrice = (product: ProductId) => (NATIVE_STORE ? storePrice(product) : Promise.resolve(null));

/**
 * Satın alımları geri yükle (iOS / Android). Mağaza yoksa (web) abonelik
 * yönetim sayfasını açar. Dönüş: kullanıcıya gösterilecek mesaj.
 */
export async function restorePurchases(): Promise<string> {
  if (!NATIVE_STORE) {
    await openManageSubscriptions();
    return "Abonelik yönetim sayfası açıldı.";
  }
  try {
    const r = await storeRestore();
    if (r.restored > 0) return "Aboneliğin geri yüklendi.";
    if (r.failed > 0) return "Satın alma bulundu ama bu hesaba bağlanamadı. Satın almayı yaptığın Çita hesabıyla giriş yap ya da destek ekibine yaz.";
    return Platform.OS === "ios" ? "Bu Apple hesabında aktif bir Çita aboneliği bulunamadı." : "Bu Google hesabında aktif bir Çita satın alması bulunamadı.";
  } catch (e) {
    if (e instanceof Error && e.message === "store_unavailable") return STORE_OFF;
    throw e;
  }
}

export function openManageSubscriptions(intent?: Pick<Intent, "manageUrl"> | null) {
  const url = intent?.manageUrl[Platform.OS === "ios" ? "ios" : "android"] ??
    (Platform.OS === "ios" ? "https://apps.apple.com/account/subscriptions" : "https://play.google.com/store/account/subscriptions");
  return Linking.openURL(url);
}
