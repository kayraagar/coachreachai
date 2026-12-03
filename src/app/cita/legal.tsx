/**
 * Çita yasal metinleri için ortak bileşenler ve sabitler.
 * Veri sorumlusu: Kayra Ağar (gerçek kişi, App Store geliştiricisi).
 * İletişim bilgileri ortam değişkeninden gelir; boşsa sayfada açıkça
 * "yayından önce doldurulacak" yazar (uydurma iletişim bilgisi yok).
 */
import type { ReactNode } from "react";

/** Metin sürümü: değişince uygulama kullanıcıdan yeniden onay ister (mobile/src/lib/consent.ts ile aynı). */
export const LEGAL_VERSION = "2026-11-27";
export const CONTROLLER = "Kayra Ağar";
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CITA_CONTACT_EMAIL || "kayraagar3@gmail.com";
export const CONTACT_ADDRESS = process.env.NEXT_PUBLIC_CITA_CONTACT_ADDRESS || "";

export function Contact() {
  return (
    <>
      {CONTACT_EMAIL ? <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> : <mark>[iletişim e-postası — yayından önce doldurulacak]</mark>}
    </>
  );
}

export function Address() {
  return <>{CONTACT_ADDRESS || <mark>[yazışma adresi — yayından önce doldurulacak]</mark>}</>;
}

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto max-w-3xl px-5 py-10 leading-relaxed [&_h2]:mt-8 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mt-5 [&_h3]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_p]:my-2 [&_table]:my-3 [&_td]:border [&_td]:p-2 [&_th]:border [&_th]:p-2 [&_th]:text-left [&_a]:underline">
      <p className="text-sm opacity-70">
        <a href="/cita/gizlilik">Gizlilik</a> · <a href="/cita/kvkk">KVKK Aydınlatma</a> · <a href="/cita/kosullar">Kullanım Koşulları</a> · <a href="/cita/destek">Destek</a>
      </p>
      <h1 className="mt-4 text-2xl font-bold">{title}</h1>
      <p className="text-sm opacity-70">Sürüm: {LEGAL_VERSION} · Çita (iOS / Android uygulaması)</p>
      {children}
    </main>
  );
}
