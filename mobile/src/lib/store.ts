/**
 * Mağaza (StoreKit) köprüsü — iOS dışı platformlar için boş sürüm.
 * Gerçek uygulama store.ios.ts içinde; Metro platforma göre seçer.
 * Web ve Android'de mağaza satın alması yok: çağıran taraf StoreNotConfigured gösterir.
 */
export type StoreOutcome =
  | { kind: "verified"; status: string; tier: string }
  | { kind: "pending" }
  | { kind: "cancelled" };

export const storeAvailable = async () => false;
export const storePrice = async (_sku: string): Promise<string | null> => null;
export async function storePurchase(_sku: string, _intentId: string): Promise<StoreOutcome> {
  throw new Error("store_unavailable");
}
export async function storeRestore(): Promise<{ restored: number; failed: number }> {
  throw new Error("store_unavailable");
}
export function startStoreSync(_onChange: () => void): () => void {
  return () => {};
}
