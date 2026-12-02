import type { Metadata } from "next";
import { Contact, LegalPage } from "../legal";

export const metadata: Metadata = { title: { absolute: "Çita · Destek" }, robots: { index: true, follow: true } };

export default function Destek() {
  return (
    <LegalPage title="Destek">
      <p>Çita ile ilgili soru, öneri ya da sorunların için bize yaz: <Contact />. Genellikle 2 iş günü içinde yanıt veririz.</p>

      <h2>Sık sorulanlar</h2>
      <h3>Programım neye göre hazırlanıyor?</h3>
      <p>Şu anki ve hedef netlerine, eksik konularına, zorlandığın derslere, çalışma tarzına ve müsait saatlerine göre; sınav gününe kadar konu tamamlama → tekrar → deneme kampı fazlarıyla.</p>
      <h3>Aboneliğimi nasıl iptal ederim?</h3>
      <p>iOS: Ayarlar → Apple Kimliği → Abonelikler → Çita. Android: Google Play → Abonelikler. Uygulamada Profil → Aboneliği yönet / geri yükle de seni bu ekrana götürür. İptal, dönem sonunda geçerli olur.</p>
      <h3>Satın aldığım aboneliği yeni telefonda nasıl geri yüklerim?</h3>
      <p>Aynı Apple / Google hesabıyla giriş yap, Profil → Aboneliği yönet / geri yükle.</p>
      <h3>Yapay zekâ iznini nasıl kapatırım?</h3>
      <p>Profil → Yapay zekâ izni. Kapatınca sohbet ve fotoğrafla soru çözümü durur; programın çalışmaya devam eder.</p>
      <h3>Hesabımı nasıl silerim?</h3>
      <p>Profil → Hesabımı sil. Hesabın, programın, sohbetlerin ve fotoğrafların kalıcı olarak silinir. Silme aboneliği durdurmaz; önce aboneliği iptal et.</p>
      <h3>Yanlış ya da uygunsuz bir yapay zekâ yanıtı gördüm.</h3>
      <p>Yanıtın altındaki &quot;Bildir&quot;e dokun; ekibimiz inceler.</p>

      <p>
        <a href="/cita/gizlilik">Gizlilik Politikası</a> · <a href="/cita/kvkk">KVKK Aydınlatma Metni</a> · <a href="/cita/kosullar">Kullanım Koşulları</a>
      </p>
    </LegalPage>
  );
}
