import type { Metadata } from "next";
import { Contact, CONTROLLER, LegalPage } from "../legal";

export const metadata: Metadata = { title: { absolute: "Çita · Gizlilik Politikası" }, robots: { index: true, follow: true } };

export default function Gizlilik() {
  return (
    <LegalPage title="Gizlilik Politikası">
      <p>
        Çita, YKS ve LGS öğrencileri için kişisel çalışma programı hazırlayan ve yapay zekâ destekli soru çözümü sunan bir mobil
        uygulamadır. Bu politika hangi verileri neden topladığımızı, kimlerle paylaştığımızı ve haklarını özetler. Ayrıntılı bilgi için{" "}
        <a href="/cita/kvkk">KVKK Aydınlatma Metni</a>&apos;ni oku.
      </p>

      <h2>Kim sorumlu?</h2>
      <p>Çita&apos;yı {CONTROLLER} geliştirir ve yayınlar; kişisel verilerin veri sorumlusudur. İletişim: <Contact />.</p>

      <h2>Topladığımız veriler</h2>
      <ul>
        <li><strong>Hesap bilgileri:</strong> ad soyad, e-posta, şifre (yalnızca güvenli özeti saklanır).</li>
        <li><strong>Çalışma bilgileri:</strong> sınav, alan, seviye, netler, hedef netler, eksik konular, müsait saatler, çalışma tarzı, program ve ilerleme, deneme sonuçları.</li>
        <li><strong>İçerik:</strong> Çita ile sohbet mesajları ve gönderdiğin soru fotoğrafları.</li>
        <li><strong>Bire Bir koçluk talebi:</strong> telefon numarası ve iletişim tercihleri (yalnızca formu doldurursan).</li>
        <li><strong>Abonelik durumu:</strong> paket ve süre. Ödeme bilgilerini Apple / Google işler; biz göremeyiz.</li>
        <li><strong>Teknik kayıtlar:</strong> hata ayıklama ve güvenlik için sunucu kayıtları.</li>
      </ul>
      <p>Konum, rehber, reklam kimliği gibi veriler toplamayız. Uygulamada reklam ve üçüncü taraf izleme (tracking) yoktur; verilerini satmayız.</p>

      <h2>Yapay zekâ ve verilerin</h2>
      <p>
        Sohbet ve fotoğrafla soru çözümü, <strong>Anthropic</strong>&apos;in Claude modelleriyle çalışır. Bu özellikleri ilk kullandığında
        senden açıkça izin isteriz. İzin verirsen; mesajın, soru fotoğrafın ve yanıt için gerekli program bilgilerin (ad, sınav, netler,
        haftalık program) yalnızca yanıt üretmek amacıyla Anthropic&apos;e (ABD) gönderilir. Anthropic API verilerini modellerini eğitmek için
        kullanmaz. İznini Profil ekranından istediğin zaman geri alabilirsin; o zaman yapay zekâ özellikleri kapanır, programın çalışmaya devam
        eder. Yapay zekâ yanıtları hatalı olabilir; uygunsuz ya da yanlış bulduğun bir yanıtı &quot;Bildir&quot; ile bize iletebilirsin.
      </p>

      <h2>Verileri kimlerle paylaşıyoruz?</h2>
      <p>
        Yalnızca hizmeti sunmak için çalıştığımız sağlayıcılarla: Supabase (veritabanı ve depolama), Vercel (sunucu), Anthropic (yapay zekâ,
        iznine bağlı), Apple / Google (abonelik). Bire Bir talebinde bulunursan koçluk ekibimizle ve eşleştiğin koçla; veli bağlantısı
        kurarsan velinle özet ilerleme bilgilerin paylaşılır (sohbetlerin ve fotoğrafların paylaşılmaz).
      </p>

      <h2>Saklama ve silme</h2>
      <p>
        Verilerini hesabın açık olduğu sürece saklarız. <strong>Profil → Hesabımı sil</strong> ile hesabını ve verilerini uygulama içinden
        kalıcı olarak silebilirsin; yedeklerden en geç 30 gün içinde temizlenir. App Store / Google Play aboneliğin varsa iptalini mağaza
        hesabından yapmalısın; hesabı silmek aboneliği otomatik durdurmaz.
      </p>

      <h2>Çocuklar</h2>
      <p>Çita 13 yaş ve üzeri öğrenciler içindir. 18 yaşından küçüksen uygulamayı velinin bilgisi dahilinde kullan.</p>

      <h2>Güvenlik</h2>
      <p>Veriler şifreli bağlantı (HTTPS) ile iletilir; her kullanıcı yalnızca kendi verilerine erişebilir (satır düzeyi erişim kuralları). Soru fotoğrafları özel depoda tutulur.</p>

      <h2>Hakların ve iletişim</h2>
      <p>KVKK kapsamındaki hakların için <a href="/cita/kvkk">KVKK Aydınlatma Metni</a>&apos;ne bak ya da <Contact /> adresine yaz.</p>

      <h2>Değişiklikler</h2>
      <p>Bu politikayı güncellersek sürüm tarihini değiştirir, önemli değişiklikleri uygulamada duyururuz.</p>
    </LegalPage>
  );
}
