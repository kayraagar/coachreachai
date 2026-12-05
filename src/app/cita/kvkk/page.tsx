import type { Metadata } from "next";
import { Address, Contact, CONTACT_ADDRESS, CONTROLLER, LegalPage } from "../legal";

export const metadata: Metadata = { title: { absolute: "Çita · KVKK Aydınlatma Metni" }, robots: { index: true, follow: true } };

export default function Kvkk() {
  return (
    <LegalPage title="KVKK Aydınlatma Metni">
      <p>
        Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu (&quot;KVKK&quot;) m.10 ve Aydınlatma Yükümlülüğünün Yerine Getirilmesinde
        Uyulacak Usul ve Esaslar Hakkında Tebliğ uyarınca, Çita mobil uygulamasını (&quot;Çita&quot;) kullananları kişisel verilerinin nasıl
        işlendiği konusunda bilgilendirmek için hazırlanmıştır.
      </p>

      <h2>1. Veri sorumlusu</h2>
      <p>
        Veri sorumlusu: <strong>{CONTROLLER}</strong> (gerçek kişi; Çita&apos;nın geliştiricisi ve App Store / Google Play yayıncısı).
        İletişim ve yazışma adresi: <Contact />.{CONTACT_ADDRESS ? <> Posta adresi: <Address />.</> : null}
      </p>

      <h2>2. İşlenen kişisel veriler</h2>
      <table>
        <thead><tr><th>Kategori</th><th>Veriler</th></tr></thead>
        <tbody>
          <tr><td>Kimlik ve iletişim</td><td>Ad soyad, e-posta adresi; Bire Bir koçluk talebinde telefon numarası ve iletişim tercihi</td></tr>
          <tr><td>Hesap güvenliği</td><td>Şifrenin geri döndürülemez özeti (şifrenin kendisi saklanmaz), oturum belirteçleri</td></tr>
          <tr><td>Eğitim ve çalışma verileri</td><td>Hazırlanılan sınav (YKS/LGS), alan, sınıf, seviye, deneme netleri ve hedef netler, eksik konular, müsait çalışma süreleri, çalışma tarzı, program görevleri ve tamamlanma durumu, çalışma süreleri, deneme sonuçları, seriler ve rozetler, isteğe bağlı hedef okul/bölüm</td></tr>
          <tr><td>Kullanıcı içeriği</td><td>Çita ile sohbet mesajları, gönderilen soru fotoğrafları, yapay zekâ yanıtları, yanlış defteri kayıtları, yapay zekâ yanıtı bildirimleri</td></tr>
          <tr><td>Veli bağlantısı</td><td>Veli hesabı ile öğrenci hesabı arasındaki bağlantı (veli; plan tamamlama, çalışma süresi ve net trendini görür; sohbetleri ve fotoğrafları görmez)</td></tr>
          <tr><td>Abonelik</td><td>Paket türü, abonelik durumu ve süresi. Ödeme ve kart bilgileri Apple / Google tarafından işlenir; Çita bu bilgilere erişmez.</td></tr>
          <tr><td>İşlem güvenliği</td><td>Sunucu kayıtları (zaman, istek türü, hata kayıtları); onay kayıtları (koşulların ve yapay zekâ izninin onay zamanı)</td></tr>
        </tbody>
      </table>
      <p>Çita özel nitelikli kişisel veri (sağlık, din vb.) toplamaz; lütfen sohbet mesajlarında ve fotoğraflarda bu tür bilgileri paylaşma.</p>

      <h2>3. İşleme amaçları ve hukuki sebepler</h2>
      <ul>
        <li><strong>Hesabın açılması, kişisel çalışma programının hazırlanması, ilerleme takibi, abonelik ve Bire Bir koçluk talebinin yürütülmesi</strong> — bir sözleşmenin kurulması veya ifasıyla doğrudan ilgili olması (KVKK m.5/2-c).</li>
        <li><strong>Sohbet mesajlarının ve soru fotoğraflarının yapay zekâ ile işlenerek yanıt üretilmesi</strong> — açık rızan (KVKK m.5/1). Bu izin isteğe bağlıdır; vermezsen yapay zekâ özellikleri kapalı kalır, programın ve diğer özellikler çalışmaya devam eder. İznini uygulamadaki Profil ekranından istediğin zaman geri alabilirsin.</li>
        <li><strong>Hesap ve sistem güvenliği, kötüye kullanımın önlenmesi, hataların giderilmesi, hizmetin geliştirilmesi (anonim istatistikler)</strong> — meşru menfaat (KVKK m.5/2-f).</li>
        <li><strong>Yasal yükümlülüklerin yerine getirilmesi ve yetkili kurumların taleplerine yanıt</strong> — kanunlarda açıkça öngörülmesi ve hukuki yükümlülük (KVKK m.5/2-a, ç).</li>
        <li><strong>Hukuki uyuşmazlıklarda hakların korunması</strong> — bir hakkın tesisi, kullanılması veya korunması (KVKK m.5/2-e).</li>
      </ul>

      <h2>4. Toplama yöntemi</h2>
      <p>Kişisel veriler; uygulamada doldurduğun formlar, tanışma soruları, sohbet ve fotoğraf gönderimi ile uygulamayı kullanırken otomatik olarak (sunucu kayıtları) elektronik ortamda toplanır.</p>

      <h2>5. Aktarım ve yurt dışına aktarım</h2>
      <p>Kişisel veriler yalnızca hizmetin sunulması için gerekli olduğu ölçüde, aşağıdaki hizmet sağlayıcılara (veri işleyen) aktarılır:</p>
      <ul>
        <li><strong>Supabase Inc.</strong> — veritabanı, kimlik doğrulama ve dosya depolama (sunucular yurt dışında)</li>
        <li><strong>Vercel Inc.</strong> — uygulama sunucusunun barındırılması (yurt dışı)</li>
        <li><strong>Anthropic PBC (ABD)</strong> — yalnızca yapay zekâ iznini verdiysen: sohbet mesajların, soru fotoğrafların ve yanıt için gerekli program bilgilerin (ad, sınav, hedef netler, haftalık program) yanıt üretmek için gönderilir. Anthropic, API üzerinden gelen verileri modellerini eğitmek için kullanmadığını taahhüt eder.</li>
        <li><strong>Apple Inc. / Google LLC</strong> — abonelik satın alma ve doğrulama (ödeme bilgileri bu şirketlerdedir)</li>
        <li>Bire Bir koçluk talebinde bulunursan, talebin seninle iletişime geçmek ve seni bir koçla eşleştirmek için Çita koçluk ekibiyle ve eşleştiğin koçla paylaşılır.</li>
        <li>Veli bağlantısı kurarsan, yukarıda belirtilen özet bilgiler bağlantılı veli hesabıyla paylaşılır.</li>
      </ul>
      <p>
        Bu sağlayıcıların sunucuları yurt dışında olduğundan, kişisel veriler KVKK m.9&apos;a uygun olarak; Kişisel Verileri Koruma Kurulu&apos;nun
        ilan ettiği standart sözleşmeler ve kanunda öngörülen diğer uygun güvenceler sağlanarak, yapay zekâ işlemesi bakımından ayrıca açık
        rızan alınarak yurt dışına aktarılır. Kişisel veriler bunların dışında üçüncü kişilere satılmaz, reklam veya profil çıkarma amacıyla
        paylaşılmaz.
      </p>

      <h2>6. Saklama süresi</h2>
      <p>
        Veriler hesabın açık olduğu sürece saklanır. Hesabını uygulamadaki &quot;Hesabımı sil&quot; seçeneğiyle sildiğinde hesabın, programın,
        sohbetlerin ve soru fotoğrafların silinir; yedeklerden en geç 30 gün içinde temizlenir. Yasal yükümlülük gereği saklanması gereken
        kayıtlar (örneğin abonelik işlem kayıtları) ilgili mevzuattaki süre boyunca saklanıp sonra silinir veya anonim hâle getirilir.
      </p>

      <h2>7. 18 yaşından küçük kullanıcılar</h2>
      <p>
        Çita 13 yaş ve üzeri öğrenciler için tasarlanmıştır; 13 yaşından küçükler hesap açmamalıdır. 18 yaşından küçüksen hesabını velinin
        bilgisi dahilinde aç ve bu metni velinle birlikte oku. Veliler, çocuklarının verilerine ilişkin haklarını aşağıdaki iletişim adresi
        üzerinden kullanabilir.
      </p>

      <h2>8. KVKK m.11 kapsamındaki hakların</h2>
      <p>Veri sorumlusuna başvurarak kişisel verilerinle ilgili olarak:</p>
      <ul>
        <li>işlenip işlenmediğini öğrenme, işlenmişse bilgi talep etme,</li>
        <li>işlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme,</li>
        <li>yurt içinde veya yurt dışında aktarıldığı üçüncü kişileri bilme,</li>
        <li>eksik veya yanlış işlenmişse düzeltilmesini isteme,</li>
        <li>KVKK m.7 çerçevesinde silinmesini veya yok edilmesini isteme,</li>
        <li>düzeltme ve silme işlemlerinin aktarılan üçüncü kişilere bildirilmesini isteme,</li>
        <li>münhasıran otomatik sistemlerle analiz edilmesi sonucu aleyhine bir sonuç çıkmasına itiraz etme,</li>
        <li>kanuna aykırı işleme sebebiyle zarara uğrarsan zararın giderilmesini talep etme</li>
      </ul>
      <p>
        haklarına sahipsin. Başvurunu <Contact /> adresine e-posta ile{CONTACT_ADDRESS ? <> ya da <Address /> adresine yazılı olarak</> : null} iletebilirsin. Başvurular en geç
        30 gün içinde ücretsiz sonuçlandırılır. Hesabını ve verilerini uygulama içinden de doğrudan silebilirsin.
      </p>
    </LegalPage>
  );
}
