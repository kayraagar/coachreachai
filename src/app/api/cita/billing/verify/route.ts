/**
 * Uygulamadan gelen satın alma / geri yükleme doğrulaması.
 * iOS (StoreKit 2): { platform: 'ios', signedTransaction: <JWS>, intentId? }.
 * Android (Play Billing): { platform: 'android', productId, purchaseToken, intentId? } — durum Google Play
 * Developer API'den okunur ve satın alma onaylanır (acknowledge).
 * İşlem Apple imzasıyla doğrulanır ve yalnızca isteyen kişinin (öğrenci ya da ödeyen veli)
 * aboneliğine yazılır. Uygulama, bu uç nokta başarılı olmadan işlemi bitirmez (finishTransaction).
 */
import { applyAppleTransaction, verifyTransaction } from "@/lib/cita/appstore";
import { billingProvider } from "@/lib/cita/billing";
import { applyPlayPurchase } from "@/lib/cita/googleplay";
import { errorResponse, HttpError, json, readJson, requireUser } from "@/lib/cita/server";

export async function POST(req: Request) {
  try {
    const { user } = await requireUser(req);
    if (billingProvider() !== "store") throw new HttpError(409, "store_disabled", "Mağaza satın alması bu sunucuda kapalı.");
    const b = await readJson<{ platform?: string; signedTransaction?: string; productId?: string; purchaseToken?: string; intentId?: string; restore?: boolean }>(req);
    if (b.intentId && !/^[0-9a-f-]{36}$/i.test(b.intentId)) throw new HttpError(400, "intent", "Geçersiz niyet kimliği.");
    if (b.platform === "android") {
      if (!b.purchaseToken || b.purchaseToken.length > 4_000 || !b.productId || !/^[a-z0-9_.]{1,100}$/.test(b.productId)) {
        throw new HttpError(400, "transaction", "Satın alma bilgisi gerekli.");
      }
      const result = await applyPlayPurchase({
        productId: b.productId, purchaseToken: b.purchaseToken, eventId: `client-${b.purchaseToken.slice(-64)}-${b.restore ? "r" : "p"}-${Math.floor(Date.now() / 3_600_000)}`,
        eventType: b.restore ? "client_restore" : "client_purchase", requesterId: user.id, intentId: b.intentId ?? null,
      });
      return json({ result });
    }
    if (b.platform !== "ios") throw new HttpError(400, "platform", "Platform ios ya da android olmalı.");
    if (!b.signedTransaction || b.signedTransaction.length > 20_000) throw new HttpError(400, "transaction", "İşlem bilgisi gerekli.");
    const tx = await verifyTransaction(b.signedTransaction);
    const result = await applyAppleTransaction({
      tx,
      eventId: `client-${tx.transactionId}`,
      eventType: b.restore ? "client_restore" : "client_purchase",
      requesterId: user.id,
      intentId: b.intentId ?? null,
    });
    return json({ result });
  } catch (e) {
    return errorResponse(e);
  }
}
