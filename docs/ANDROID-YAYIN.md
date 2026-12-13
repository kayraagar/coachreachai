# Çita Android yayın planı

Durum (12 Ara 2026): Expo uygulaması Android'e hazır yapılandırılmış (`com.kayraagar.cita`). Google Play satın alma
kodu yazıldı ama **henüz bir cihazda denenmedi**. Bu belge kalan adımları sırayla listeler. (İ) = insan (sen) yapar.

## 1. Kodda yapılanlar

- `mobile/src/lib/store.android.ts`: Play Billing (expo-iap). Abonelik için temel planın offerToken'ı, niyet kimliği
  `obfuscatedAccountId` olarak gider. Doğrulanmadan işlem bitirilmez.
- `src/lib/cita/googleplay.ts`: Google Play Developer API ile doğrulama (servis hesabı, ek kütüphane yok), abonelik
  kaydı, **acknowledge** (3 gün içinde onaylanmayan satın almayı Google iade eder), RTDN işleme, iade (voided).
- `src/app/api/cita/billing/verify`: `platform: "android"` kabul ediyor.
- `src/app/api/cita/billing/store/android?token=…`: RTDN (Pub/Sub push) uç noktası.
- `packages/cita-core/src/googleplay.ts`: durum kuralları + testler.
- Ekran metinleri platforma göre (Apple/Google hesabı, abonelik yönetimi yolu).

## 2. Yerel deneme (emülatör)

Gerekli: **JDK 17** (makinede yalnız Java 8 var), Android SDK (kurulu), AVD `Medium_Phone_API_36.1` (Play Store'lu, kurulu).

```bash
brew install --cask zulu@17
```
```bash
cd mobile && JAVA_HOME=$(/usr/libexec/java_home -v 17) npx expo run:android
```
Kontrol listesi: tanışma → ilk hafta → kayıt → **teklif ekranı** → sohbet → fotoğraf (kamera izni) → bildirimler.
Satın alma yalnızca Play Console'a yüklenmiş bir derlemede ve test hesabıyla çalışır (adım 4).

Alternatif: bulutta derleme (yerel JDK gerekmez):
```bash
cd mobile && npx eas-cli build -p android --profile preview
```

## 3. Google Play Console (İ)

1. Geliştirici hesabı (25 $, tek sefer) ve kimlik doğrulaması. **Yeni kişisel hesaplarda yayından önce 14 gün boyunca
   en az 12 test kullanıcısıyla kapalı test zorunlu.** Kuruluş (şirket) hesabıysa bu şart yok. Takvimi buna göre planla.
2. Uygulama oluştur: ad "Çita", varsayılan dil Türkçe, uygulama, ücretsiz.
3. Mağaza girişi: kısa/uzun açıklama (App Store metninden), simge 512×512, öne çıkan görsel 1024×500, telefon
   ekran görüntüleri (App Store görselleri 9:16'ya kırpılabilir).
4. Uygulama içeriği formları: gizlilik politikası URL'si, **veri güvenliği** (App Privacy yanıtlarıyla aynı),
   reklam yok, **hedef kitle 13+** (13 altı seçilirse Aileler politikası devreye girer), içerik derecelendirme anketi,
   hesap silme URL'si (uygulama içinden silme var; web adresi de istenir).
5. **Ürünler → Abonelikler:** `cita_plus_monthly` (temel plan: aylık, otomatik yenilenen, 499,99 TL),
   `cita_birebir_monthly`. **Ürünler → Uygulama içi ürünler:** `cita_plus_sinav` (tek seferlik, 1.999,99 TL;
   App Store'daki fiyat takvimini elle güncelle).
6. **Servis hesabı:** Google Cloud'da servis hesabı + JSON anahtar → Play Console → Kullanıcılar ve izinler →
   davet et, "Finansal verileri görüntüleme" + "Siparişleri ve abonelikleri yönetme". Anahtar JSON'u Vercel'de
   `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` olarak (base64 ya da ham) sunucu ortam değişkeni yap. **Mobil .env'e koyma.**
7. **RTDN:** Google Cloud Pub/Sub'da konu (`google-play-developer-notifications@system.gserviceaccount.com`'a yayımlama
   izni) + push aboneliği → `https://cita-kappa.vercel.app/api/cita/billing/store/android?token=<rastgele>`.
   Aynı rastgele değeri Vercel'de `GOOGLE_RTDN_TOKEN` yap. Play Console → Para kazanma ayarları → konu adını gir → test bildirimi gönder.
8. Lisans testi: Ayarlar → Lisans testi → test Gmail hesaplarını ekle (gerçek ödeme alınmaz).

## 4. Derleme ve test kanalı

1. `eas.json` → `submit.production.android` için Play servis hesabı anahtarı (EAS'a yüklenir).
2. `npx eas-cli build -p android --profile production` → `.aab`.
3. İlk yükleme Play Console'dan elle: **Dahili test** kanalı → test kullanıcıları → satın almayı lisans test hesabıyla dene:
   aylık Çita+, sınava kadar paketi, iptal, geri yükleme, iade (Play Console'dan sipariş iadesi → RTDN → erişim kapanmalı).
4. Kapalı test (12 kişi × 14 gün, kişisel hesapsa) → üretime erişim başvurusu → üretim.

## 5. Bilinen açıklar

- Android satın alma akışı gerçek Play ortamında hiç denenmedi; adım 4.3 tamamlanmadan üretime çıkma.
- Çita+ → Bire Bir yükseltmesi Android'de `subscriptionProductReplacementParams` ile yapılmalı; şu an yeni satın alma olarak gider
  (Bire Bir zaten form/ekip üzerinden satılıyor, mağazada henüz yok).
- Abonelik yükseltmesinde `linkedPurchaseToken` zinciri izlenmiyor (aynı sipariş kökü kullanılıyor); yükseltme açılınca ele alınacak.
