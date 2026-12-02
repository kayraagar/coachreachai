/**
 * Onaylar ve yasal metinler.
 * - 'terms': Kullanım Koşulları + Gizlilik Politikası + KVKK Aydınlatma Metni okundu (kayıtta).
 * - 'ai': mesaj ve soru fotoğraflarının yapay zekâ (Anthropic, ABD) ile işlenmesi izni
 *   (App Store 5.1.2(i), KVKK açık rıza). Sunucu, izin yoksa yapay zekâyı çağırmaz.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as WebBrowser from "expo-web-browser";
import { config, supabase } from "./supabase";

/** Sunucudaki yasal metin sürümüyle aynı (src/app/cita/legal.tsx). */
export const LEGAL_VERSION = "2026-11-27";

export type LegalPage = "gizlilik" | "kvkk" | "kosullar" | "destek";
const base = () => (process.env.EXPO_PUBLIC_LEGAL_BASE_URL || config.apiUrl || "").replace(/\/$/, "");
export const legalUrl = (page: LegalPage) => `${base()}/cita/${page}`;
export const openLegal = (page: LegalPage) => WebBrowser.openBrowserAsync(legalUrl(page));

export type Consent = { terms_version: string | null; terms_at: string | null; ai_granted_at: string | null; ai_revoked_at: string | null };

export async function getConsent(): Promise<Consent | null> {
  const { data } = await supabase.from("user_consents").select("terms_version, terms_at, ai_granted_at, ai_revoked_at").maybeSingle();
  return (data as Consent | null) ?? null;
}

export const aiAllowed = (c: Consent | null) => !!c?.ai_granted_at && !c.ai_revoked_at;

export async function recordConsent(kind: "terms" | "ai", granted = true): Promise<Consent> {
  const { data, error } = await supabase.rpc("cita_record_consent", { p_kind: kind, p_version: LEGAL_VERSION, p_granted: granted });
  if (error) throw new Error(error.message);
  return data as Consent;
}

// Kayıtta onaylanıp e-posta doğrulaması beklenirken: oturum açılınca sunucuya yazılır.
const PENDING = "cita.termsAccepted";
export const rememberTermsAccepted = () => AsyncStorage.setItem(PENDING, LEGAL_VERSION);
export async function flushPendingTerms(): Promise<void> {
  const v = await AsyncStorage.getItem(PENDING);
  if (!v) return;
  await recordConsent("terms");
  await AsyncStorage.removeItem(PENDING);
}
