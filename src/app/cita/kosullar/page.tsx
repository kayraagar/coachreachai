import type { Metadata } from "next";
import { Contact, CONTROLLER, LegalPage } from "../legal";

export const metadata: Metadata = { title: { absolute: "Çita · Kullanım Koşulları" }, robots: { index: true, follow: true } };

export default function Kosullar() {
  return (
    <LegalPage title="Kullanım Koşulları ve Abonelik Sözleşmesi">
      <p>
        Bu koşullar, {CONTROLLER} tarafından sunulan Çita mobil uygulamasının (&quot;Çita&quot;) kullanımını düzenler. Hesap açarak bu
        koşulları ve <a href="/cita/gizlilik">Gizlilik Politikası</a>&apos;nı kabul etmiş olursun. Uygulamayı App Store&apos;dan indirdiysen
        Apple&apos;ın Standart Lisans Sözleşmesi (Standard EULA) de geçerlidir; bu koşullarla çelişen bir hüküm varsa senin lehine olan uygulanır.
      </p>

      <h2>1. Hizmet</h2>
      <p>
        Çita; tanışma sorularına, netlerine, eksik konularına ve müsait zamanına göre sınav gününe kadar kişisel çalışma programı hazırlar,
        ilerlemeni takip eder, yapay zekâ ile soru çözümü ve sohbet desteği sunar ve isteğe bağlı olarak insan koçla eşleşme (Çita Bire Bir)
        talebi almanı sağlar.
      </p>

      <h2>2. Hesap ve yaş</h2>
      <ul>
        <li>Hesap açmak için en az 13 yaşında olmalısın. 18 yaşından küçüksen hesabını velinin bilgisi ve onayıyla açmalısın.</li>
        <li>Verdiğin bilgilerin doğru olmasından ve şifreni korumaktan sen sorumlusun.</li>
        <li>Hesabını istediğin zaman Profil → Hesabımı sil ile kapatabilirsin.</li>
      </ul>

      <h2>3. Yapay zekâ ile ilgili önemli uyarı</h2>
      <ul>
        <li>Yapay zekâ yanıtları otomatik üretilir ve <strong>hatalı olabilir</strong>. Çözümleri ve bilgileri ders kitapların, öğretmenlerin veya resmî kaynaklarla kontrol et.</li>
        <li>Çita bir öğretmen, rehber öğretmen ya da uzman yerine geçmez; sınav başarısı garanti edilmez.</li>
        <li>Yapay zekâ özellikleri yalnızca veri paylaşımı iznini verdiğinde çalışır (bkz. Gizlilik Politikası).</li>
        <li>Uygunsuz ya da yanlış bulduğun yanıtları uygulamadaki &quot;Bildir&quot; seçeneğiyle iletebilirsin.</li>
      </ul>

      <h2>4. Kullanım kuralları</h2>
      <p>Çita&apos;yı yalnızca kişisel eğitim amacıyla kullanabilirsin. Şunları yapmamalısın: başkasının hesabını kullanmak; hizmeti bozacak, aşırı yükleyecek ya da kotaları aşmaya yönelik otomatik kullanım; yasa dışı, zarar verici, müstehcen veya başkalarının haklarını ihlal eden içerik göndermek; uygulamayı tersine mühendislikle kopyalamak. Bu kuralların ihlalinde hesabı askıya alabiliriz.</p>

      <h2>5. Paketler ve kullanım hakları</h2>
      <ul>
        <li><strong>Çita Ücretsiz:</strong> ilk haftanın programı, toplam 3 soru çözümü ve 3 Çita mesajı.</li>
        <li><strong>Çita+ (aylık abonelik):</strong> sınava kadar her hafta program ve dönem planı, günde 30 Çita mesajı, günde 10 fotoğraflı soru çözümü, yanlış defteri ve kişisel tekrarlar.</li>
        <li><strong>Çita Bire Bir:</strong> koçluk talebi formuyla başlar; koçluk hizmetinin kapsamı, ücreti ve koşulları ekibimizle ayrıca kararlaştırılır.</li>
        <li>Kullanım sınırları hizmetin sürdürülebilirliği için uygulanır ve uygulamada gösterilir.</li>
      </ul>

      <h2>6. Abonelik, yenileme ve iptal (Çita+)</h2>
      <ul>
        <li>Ödeme, satın alma onaylandığında Apple (App Store) ya da Google (Google Play) hesabından tahsil edilir. Güncel fiyat satın alma ekranında gösterilir.</li>
        <li><strong>Abonelik, dönem bitiminden en az 24 saat önce iptal edilmezse aynı süre ve fiyatla otomatik olarak yenilenir</strong>; yenileme ücreti dönem bitimine 24 saat kala hesabından alınır.</li>
        <li>Aboneliğini cihazındaki Ayarlar → Apple Kimliği → Abonelikler (iOS) ya da Google Play → Abonelikler (Android) bölümünden yönetebilir ve iptal edebilirsin. İptal, içinde bulunulan dönemin sonunda geçerli olur.</li>
        <li>İade talepleri Apple / Google&apos;ın iade politikalarına tabidir ve ilgili mağaza üzerinden yapılır.</li>
        <li>Uygulamayı ya da hesabını silmek aboneliği iptal etmez.</li>
      </ul>

      <h2>7. Fikri mülkiyet</h2>
      <p>Çita&apos;nın yazılımı, tasarımı, Çita karakteri ve içerikleri {CONTROLLER}&apos;a aittir. Gönderdiğin mesaj ve fotoğrafların hakları sende kalır; bunları yalnızca hizmeti sunmak için işleriz.</p>

      <h2>8. Sorumluluğun sınırı</h2>
      <p>Çita &quot;olduğu gibi&quot; sunulur. Kesintisiz ve hatasız çalışacağı garanti edilmez. Kanunun izin verdiği ölçüde, yapay zekâ yanıtlarına dayanarak alınan kararlardan doğan dolaylı zararlardan sorumlu değiliz. Tüketici mevzuatından doğan hakların saklıdır.</p>

      <h2>9. Değişiklikler ve fesih</h2>
      <p>Koşulları güncelleyebiliriz; önemli değişikliklerde uygulamada yeniden onay isteriz. Hizmeti sonlandırmamız hâlinde aktif aboneler önceden bilgilendirilir.</p>

      <h2>10. Uygulanacak hukuk ve iletişim</h2>
      <p>Bu koşullara Türkiye Cumhuriyeti hukuku uygulanır. Tüketici sıfatıyla Tüketici Hakem Heyetlerine ve Tüketici Mahkemelerine başvurma hakkın saklıdır. İletişim: <Contact />.</p>
    </LegalPage>
  );
}
