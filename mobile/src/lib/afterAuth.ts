import { importDraft, loadDraft, type ImportResult } from "./draft";
import { flushPendingTerms } from "./consent";

/**
 * Giriş/kayıt sonrası: cihazdaki taslak varsa hesaba aktar.
 * Ağ hatasında taslak cihazda kalır ve aynı requestId ile tekrar denenir.
 */
/** Taslak hesaba ilk kez aktarıldıysa (ilk program yeni kaydedildi) Çita+ teklifine, yoksa ana sayfaya. */
export const routeAfterImport = (result: ImportResult | null) => (result?.status === "imported" ? "/teklif" : "/");

export async function importPendingDraft(): Promise<{ result: ImportResult | null; message: string | null }> {
  await flushPendingTerms().catch(() => undefined); // kayıtta onaylanan koşullar (e-posta doğrulaması sonrası)
  const draft = await loadDraft();
  if (!draft) return { result: null, message: null };
  const result = await importDraft(draft);
  if (result.status === "plan_exists")
    return { result, message: "Hesabında zaten bir program var; mevcut programın korundu. Değişiklikleri Koç sekmesinden önerebilirsin." };
  return { result, message: null };
}
