# Çita — App Store yayın hazırlığı

Geliştirici hesabı: **Kayra Ağar** (bireysel). App Store'da satıcı adı olarak "Kayra Ağar" görünür.
Bu belge App Store Connect'e girilecek bilgileri, uygulamada yapılan uyum değişikliklerini ve
yayından önce kalan adımları içerir. Durum: 2026-11-27.

> Hukuki metinler (KVKK, gizlilik, koşullar) bir avukat tarafından kontrol edilmeden yayınlanmamalı.
> Aşağıdaki hukuki notlar genel bilgidir, hukuki danışmanlık değildir.

---

## 1. Uygulamada yapılanlar (kodda hazır)

| App Store kuralı | Durum |
|---|---|
| 5.1.1(v) Hesap açılan uygulamada uygulama içinden hesap silme | Profil → **Hesabımı sil** (sunucu: `DELETE /api/cita/me`; fotoğraflar + hesap + tüm kayıtlar silinir) |
| 5.1.1(i) Gizlilik politikası uygulamada ve mağaza sayfasında | `/cita/gizlilik` (web) + Profil, kayıt ve paket ekranında bağlantı |
| 5.1.2(i) Kişisel verinin üçüncü taraf yapay zekâya gönderilmeden önce açık izin | İlk kullanımda **"Yapay zekâ için izin"** kartı; izin sunucuda tutulur, izin yoksa sunucu yapay zekâyı çağırmaz; Profil'den geri alınabilir |
| 3.1.2 Abonelik bilgilendirmesi (ad, süre, fiyat, otomatik yenileme, koşul/gizlilik bağlantısı, geri yükleme) | Paketler ekranında Çita+ kartının altında |
| 3.1.2(a) Ücretsiz deneme yok | Kodda kapalı (`TRIAL_DAYS = 0`); App Store Connect'te tanıtım teklifi **tanımlama** |
| Yapay zekâ içeriği için bildirim yolu | Her Çita yanıtının altında **⚑ Bildir** (yanlış/uygunsuz/zararlı/diğer) → `ai_reports` |
| Yaş | Kayıtta "13 yaşından büyüğüm; 18 altıysam velimin onayıyla" beyanı; koşullarda 13+ |
| İzin metinleri | Kamera ve fotoğraf erişimi açıklamaları Türkçe (`app.json`) |
| Şifreleme beyanı | `ITSAppUsesNonExemptEncryption = false` |
| Gizlilik bildirimi (privacy manifest) | `app.json → ios.privacyManifests` (izleme yok; UserDefaults: CA92.1) |
| Sürüm | 1.0.0 (build 1), `eas.json` hazır |

Yasal sayfalar (oturum gerektirmez): `/cita/gizlilik`, `/cita/kvkk`, `/cita/kosullar`, `/cita/destek`.
İletişim e-postası: kayraagar3@gmail.com (kodda varsayılan; `NEXT_PUBLIC_CITA_CONTACT_EMAIL` ile değiştirilebilir). Yazışma adresi: `NEXT_PUBLIC_CITA_CONTACT_ADDRESS` (henüz boş).
(boşsa sayfada "yayından önce doldurulacak" yazar).

---

## 2. App Store Connect bilgileri (kopyala-yapıştır)

**Ad:** Çita: YKS ve LGS Koçun
**Alt başlık (30):** Kişisel program, soru çözümü
**Kategori:** Eğitim (ikincil: Verimlilik)
**Fiyat:** Ücretsiz (uygulama içi satın alma: Çita+)
**Destek URL'si:** `https://<alan-adı>/cita/destek`
**Gizlilik Politikası URL'si:** `https://<alan-adı>/cita/gizlilik`
**Telif:** © 2026 Kayra Ağar

**Anahtar kelimeler (100):** `yks,lgs,tyt,ayt,deneme,net,ders programı,soru çözümü,koç,çalışma,sınav,lise,üniversite`

**Açıklama:**
```
Çita, YKS ve LGS'ye hazırlanan öğrenciler için kişisel çalışma koçun.

• Sana özel program: Şu anki ve hedef netlerine, eksik konularına, zorlandığın derslere, çalışma tarzına ve boş zamanına göre sınav gününe kadar plan.
• Eksik konu seçimi: Her dersin konularından eksiklerini seç; program onları sınavdan önce bitirecek şekilde yayılır.
• Dönem planı: Konu tamamlama → tekrar → deneme kampı.
• Soru çözümü: Takıldığın sorunun fotoğrafını gönder; önce ipucu, istersen adım adım çözüm.
• Çita ile sohbet: Konu anlatımı, soru çözümü ve programına dair sorular.
• Kaynak önerileri: Soru bankaları, branş ve genel denemeler.
• Takip: Seri, rozetler, deneme netleri ve ders bazında analiz.

Çita Ücretsiz: ilk haftanın programı, 3 soru çözümü ve 3 Çita mesajı.
Çita+ (aylık abonelik): her hafta program ve tüm dönem planı, günde 30 mesaj, günde 10 fotoğraflı soru çözümü, yanlış defteri ve kişisel tekrarlar.

Abonelik, dönem bitiminden en az 24 saat önce iptal edilmezse otomatik yenilenir. Ödeme Apple hesabından alınır; aboneliği Ayarlar'dan yönetebilir ve iptal edebilirsin.
Kullanım Koşulları: https://<alan-adı>/cita/kosullar
Gizlilik Politikası: https://<alan-adı>/cita/gizlilik
```

### Abonelik ürünü
| Alan | Değer |
|---|---|
| Abonelik grubu | Çita |
| Ürün kimliği | `cita_plus_monthly` (kodla aynı olmalı) |
| Süre | 1 ay, otomatik yenilenen |
| Fiyat | 499,99 TL (Türkiye), diğer ülkeler otomatik |
| Tanıtım teklifi | **Yok** |
| Görünen ad / açıklama | Çita+ · Her hafta program, günde 30 mesaj ve 10 soru çözümü |

### Uygulama gizliliği (App Privacy) yanıtları
İzleme (tracking): **Hayır**. Toplanan veriler, hepsi **kullanıcıya bağlı**, amaç **Uygulama İşlevselliği**:

| Apple kategorisi | Veri | Not |
|---|---|---|
| İletişim bilgileri | Ad, E-posta, Telefon numarası | Telefon yalnızca Bire Bir talebinde |
| Kullanıcı içeriği | Fotoğraflar, Diğer kullanıcı içeriği | Soru fotoğrafları, sohbet mesajları |
| Tanımlayıcılar | Kullanıcı kimliği | Hesap kimliği |
| Satın almalar | Satın alma geçmişi | Abonelik durumu |
| Kullanım verileri | Ürün etkileşimi | Program/görev tamamlama, çalışma süresi |
| Diğer veriler | Eğitim bilgileri | Sınav, netler, eksik konular |

Toplanmayanlar: konum, kişiler, sağlık, finansal bilgi, tarama geçmişi, reklam verisi, tanılama (crash SDK yok).

### Yaş derecelendirmesi
Anket yanıtları: şiddet, cinsellik, kumar vb. **Yok**; sınırsız web erişimi **Hayır**; kullanıcılar arası iletişim
**Hayır** (sohbet yalnızca yapay zekâ ile); yapay zekâ ile üretilen içerik **Var, eğitim odaklı**. Hedef kitle 13 yaş
ve üzeri öğrenciler (LGS: 13–14). Anketin verdiği derecelendirmeyi kontrol et.

### İnceleme notları (App Review Information)
```
Çita, YKS/LGS öğrencileri için çalışma programı ve yapay zekâ destekli soru çözümü sunar.

Demo hesap: <inceleme e-postası> / <şifre>   (Çita+ etkin, örnek program ve deneme verisi içerir)

• Yapay zekâ: Sohbet ve fotoğrafla soru çözümü Anthropic Claude ile çalışır. Kişisel veri gönderilmeden önce uygulama açık izin ister (Koç sekmesi / Çita'ya sor); izin Profil'den geri alınabilir.
• Hesap silme: Profil → Hesabımı sil.
• Çita+ uygulama içi satın almadır (cita_plus_monthly).
• Çita Bire Bir: Uygulamada satış yoktur; öğrenci yalnızca gerçek zamanlı, bire bir insan koçluğu için iletişim talebi bırakır (3.1.3(d)). Koçluk ücreti uygulama dışında, koç ile kararlaştırılır.
```

---

## 3. Yayından önce kalan adımlar

### A. Uygulama içi satın alma (StoreKit 2) — kod hazır, sandbox testi kaldı
**Nasıl çalışır:**
1. Uygulama sunucudan satın alma niyeti alır (`POST /api/cita/billing`). Niyet kimliği StoreKit'e
   `appAccountToken` olarak verilir (`expo-iap`, `mobile/src/lib/store.ios.ts`).
2. Apple'ın imzalı işlemi (JWS) `POST /api/cita/billing/verify` uç noktasına gider. Sunucu imzayı
   Apple Root CA G3'e kadar doğrular ve aboneliği yazar.
3. Uygulama işlemi (`finishTransaction`) **yalnızca sunucu onayladıktan sonra** bitirir. Onaylanmayan
   işlem bir sonraki açılışta yeniden denenir.
4. Yenileme, iptal, fatura sorunu ve iade bildirimleri Apple'dan `POST /api/cita/billing/store/ios` adresine gelir
   (App Store Server Notifications v2).
5. "Satın alımları geri yükle" (Paketler, Profil, Bire Bir) StoreKit'i eşitler ve aktif abonelikleri sunucuya doğrulatır.
6. Web, Android ve Expo Go'da mağaza yoktur: satın alma "kullanılamıyor" der, geri yükleme ise abonelik sayfasını açar.

**Kurulum:**
- Sunucu ortamı:
  - `CITA_BILLING_PROVIDER=store`
  - `APPLE_BUNDLE_ID=com.kayraagar.cita`
  - `APPLE_APP_ID=<App Store Connect'teki Apple ID, sayı>`: Production doğrulaması için. Yoksa yalnızca Sandbox kabul edilir.
- App Store Connect → Uygulama → App Information → **App Store Server Notifications**:
  - Production URL: `https://<canlı-sunucu>/api/cita/billing/store/ios`
  - Sandbox URL: aynı adres
  - Version 2
- Abonelik ürün kimlikleri: `cita_plus_monthly` (ve ileride `cita_birebir_monthly`). Bunlar aynı abonelik grubunda olmalı.

**Sandbox testi:**
1. App Store Connect → Users and Access → Sandbox → test hesabı oluştur.
2. iPhone: Ayarlar → App Store → Sandbox Hesabı ile giriş yap.
3. Development build kur (Expo Go'da StoreKit çalışmaz):
   - `eas build --profile development --platform ios`
   - ya da Mac'te `npx expo run:ios --device`
4. Çita'da Paketler → Çita+ → Onayla ve satın al. Apple ekranı "[Environment: Sandbox]" gösterir.
5. Kontrol: Supabase'de `subscriptions` tablosunda `provider = app_store` ve `status = active`; `billing_events` tablosunda `client_purchase`.
6. Sandbox'ta aylık abonelik 5 dakikada yenilenir. `DID_RENEW` bildirimi gelip `expires_at` ilerlemeli.
7. Ayarlar'dan iptal et: bildirimden sonra `status = canceled`, dönem bitince `expired`.
8. Uygulamayı silip kur, giriş yap, "Satın alımları geri yükle" de. Paket geri gelmeli.

Alternatif: 1.0'ı ücretsiz yayınla, Çita+ 1.1'de gelsin.

### B. Canlı altyapı
- **Canlı veritabanı: "cita db" (`xdiuhwvwjsgiaiiuexae`), ücretsiz plan.** 2026-12-03'te canlıya hazırlandı:
  test hesabı, sahipsiz 9 soru fotoğrafı ve 6 test mağazası kaydı silindi, `trial_days` 0 yapıldı. 001–020 ve
  kaynak kataloğu (105) kurulu. Bundan sonra testler **yerelde** (Supabase CLI + Docker) yapılır, bu projede değil.
  - Yönetici: kayraagar3@gmail.com (2026-12-03).
  - Ücretsiz plan sınırları: 7 gün hareketsizlikte proje duraklar (inceleme öncesi kontrol et), 500 MB veritabanı,
    1 GB depolama, otomatik yedek yok. Gelir başlayınca Pro'ya geç.
  - Authentication → URL Configuration: Site URL ve `cita://` yönlendirmesi.
  - E-posta doğrulaması **kapalı kalacak** (karar 2026-12-03; kayıt olan hemen girer). "Şifremi unuttum" e-postası için yine
    SMTP gerekir: Supabase'in yerleşik e-postası yalnızca ekip üyelerine ve çok sınırlı gönderir; ücretsiz bir SMTP
    (ör. Resend, Brevo) bağla. Doğrulamayı açmak istersen önce SMTP'yi bağla.
- **Canlı sunucu: https://cita-kappa.vercel.app** (Vercel projesi `cita`, Production Branch `cita/mvp`, 2026-12-04).
  Yasal sayfalar 200, API oturum ister, canlı Claude anahtarıyla sohbet test edildi.
  - Apple bildirim adresi: `https://cita-kappa.vercel.app/api/cita/billing/store/ios`
  - Destek URL'si: `https://cita-kappa.vercel.app/cita/destek`, Gizlilik URL'si: `https://cita-kappa.vercel.app/cita/gizlilik`
  - Mobil derlemeler (`eas.json`, tüm profiller) bu adrese ve "cita db"ye bağlı.
- **Sunucu (Vercel):** Next uygulamasını yayınla; ortam değişkenleri:
  `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
  `CITA_AI_PROVIDER=anthropic`, `ANTHROPIC_API_KEY` (Claude konsolunda "Başka bir yerde" → anahtar),
  `CITA_BILLING_PROVIDER=store`, `NEXT_PUBLIC_CITA_CONTACT_EMAIL`, `NEXT_PUBLIC_CITA_CONTACT_ADDRESS`,
  `NEXT_PUBLIC_SITE_URL`.
- **Mobil ortam (EAS):** `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_API_URL`
  (canlı sunucu adresi).
- **E-posta:** Türkçe doğrulama e-postası şablonu (SMTP yukarıda).

### C. Apple tarafı (yalnızca sen yapabilirsin)
1. App Store Connect → Agreements, Tax, and Banking: **Paid Applications** sözleşmesi, banka hesabı, vergi formu
   (Türkiye'de bireysel geliştirici: W-8BEN).
2. Bundle ID: `com.kayraagar.cita` (karar verildi; ilk yüklemeden sonra değişmez). Developer → Identifiers'da
   bu kimlikle App ID oluştur, **In-App Purchase** yeteneği açık olsun.
3. Uygulama kaydı + abonelik ürünü (yukarıdaki tablo) + görseller (`docs/brand/app-store`, 1320×2868).
4. Expo hesabı: `npx eas login`, ardından `npx eas build -p ios --profile production` ve `npx eas submit -p ios`
   (Apple girişini ve iki adımlı doğrulamayı sen yaparsın).
5. İnceleme için demo hesap (Çita+ etkin) — canlı veritabanı hazır olunca açarım.

### D. KVKK ve hukuk
- İletişim e-postası ve yazışma adresini ver (yasal sayfalara girer).
- **Yurt dışına aktarım (KVKK m.9):** Supabase, Vercel ve Anthropic ile veri işleme sözleşmelerini (DPA) imzala;
  Kurul'un standart sözleşmesi kullanılıyorsa imzadan sonra **5 iş günü içinde Kurum'a bildirim** gerekir.
- **VERBİS:** Yıllık çalışan sayısı 50'den az ve yıllık mali bilanço 100 milyon TL'den az olan, ana faaliyeti
  özel nitelikli veri işlemek olmayan veri sorumluları kayıttan muaftır (Kurul kararı); durumunu kontrol et.
- Bire Bir koçluk satışı uygulama dışında yapılacaksa: koçluk hizmeti için ayrı mesafeli satış sözleşmesi,
  ön bilgilendirme formu ve fatura süreci.
- Metinlerin avukat kontrolü.

### E. Sonra (Google Play)
Play Console hesabı, Play Billing entegrasyonu, Data safety formu, 18 yaş altı için Families politikası değerlendirmesi.

## Sınava kadar Çita+ (tek ödeme) — App Store Connect kurulumu (12 Ara 2026)

Kod hazır (`cita_plus_sinav`, bkz. `packages/cita-core/src/entitlements.ts`). Yayına almak için:

1. **Uygulama İçi Satın Almalar → + → Yenilenmeyen Abonelik (Non-Renewing Subscription).**
   Referans adı: `Sınava kadar Çita+`, Ürün kimliği: **`cita_plus_sinav`** (birebir aynı olmalı).
2. **Fiyat (Türkiye):** 1.999,99 TL. Ardından **planlı fiyat değişiklikleri** ekle (kodla aynı takvim):
   1 Şub 2027 → 1.399,99 · 15 Mar 2027 → 999,99 · 15 Nis 2027 → 799,99 · 1 May 2027 → 599,99.
   15 Mayıs 2027'de ürünü satıştan kaldır (kod da o tarihten sonra seçeneği göstermez).
   Not: Apple'ın TL fiyat noktalarında bu tutarlar yoksa en yakın noktayı seç ve `EXAM_PASS_PRICES`'ı ona göre güncelle.
3. **Yerelleştirme (tr):** Görünen ad `Sınava kadar Çita+`; açıklama: `Haziran 2027 sınavlarına kadar tüm Çita+ özellikleri. Tek ödeme, yenilenmez.`
4. **İnceleme ekran görüntüsü:** Paketler ekranında iki seçeneğin göründüğü ekran.
5. **İnceleme notu:** "Yenilenmeyen abonelik; erişim 30 Haziran 2027'de biter. Satın alma hesaba bağlıdır ve
   aynı Çita hesabıyla tüm cihazlarda açılır; 'Satın alımları geri yükle' de çalışır."
6. Ürünü **yeni uygulama sürümüyle birlikte** incelemeye gönder (ilk uygulama içi ürün sürümle gönderilir).

İlk program teklifi: taslak hesaba ilk aktarıldığında `app/teklif.tsx` bir kez açılır (sınava kadar seçili gelir,
"Şimdilik ücretsiz devam et" her zaman var). Deneme süresi kapalı kalır (`TRIAL_DAYS = 0`).
