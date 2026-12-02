/**
 * Uygulamadan gelen satın alma / geri yükleme doğrulaması (StoreKit 2).
 * Gövde: { platform: 'ios', signedTransaction: <JWS>, intentId?: <satın alma niyeti> }.
 * İşlem Apple imzasıyla doğrulanır ve yalnızca isteyen kişinin (öğrenci ya da ödeyen veli)
 * aboneliğine yazılır. Uygulama, bu uç nokta başarılı olmadan işlemi bitirmez (finishTransaction).
 */
import { applyAppleTransaction, verifyTransaction } from "@/lib/cita/appstore";
import { billingProvider } from "@/lib/cita/billing";
import { errorResponse, HttpError, json, readJson, requireUser } from "@/lib/cita/server";

export async function POST(req: Request) {
  try {
    const { user } = await requireUser(req);
    if (billingProvider() !== "store") throw new HttpError(409, "store_disabled", "Mağaza satın alması bu sunucuda kapalı.");
    const b = await readJson<{ platform?: string; signedTransaction?: string; intentId?: string; restore?: boolean }>(req);
    if (b.platform !== "ios") throw new HttpError(400, "platform", "Şimdilik yalnızca iOS destekleniyor.");
    if (!b.signedTransaction || b.signedTransaction.length > 20_000) throw new HttpError(400, "transaction", "İşlem bilgisi gerekli.");
    if (b.intentId && !/^[0-9a-f-]{36}$/i.test(b.intentId)) throw new HttpError(400, "intent", "Geçersiz niyet kimliği.");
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
