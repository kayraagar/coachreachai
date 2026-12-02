# Çita — karakter kılavuzu

Çita, uygulamanın **tek** maskotudur. Uygulamada, mağaza görsellerinde, web panelinde, e-postalarda ve
sosyal medyada hep bu karakter kullanılır. Eski SVG çizim (düz turuncu yüz + ter bandı) emekliye ayrıldı.

## Kaynak dosyalar (bu klasör)
| Dosya | İçerik |
|---|---|
| `referans-sayfasi.webp` | Resmî karakter referansı: önden, üç çeyrek, yandan + 5 temel ifade |
| `pozlar-tam-boy.webp` | 6 tam boy poz (şeffaf zemin) |
| `pozlar-yarim-boy.webp` | 6 yarım boy ifade (şeffaf zemin) |
| `onizleme-koyu-zemin.png` | Kesilmiş pozların uygulamanın koyu zemininde kontrol sayfası |
| `tools/kes.py` | Yukarıdaki sayfalardan tek tek şeffaf PNG üreten betik |

Yeni poz/ifade üretilecekse **referans-sayfasi.webp** esas alınır ve aynı 3B, yumuşak "kil" görünümü korunur.

## Karakterin değişmeyen özellikleri
- **Tür ve yaş hissi:** genç, sevimli, sportif bir çita; iri yuvarlak kafa, kısa gövde.
- **Kürk:** sıcak turuncu (#F2A030 civarı) üzerinde koyu kahve-lacivert benekler; ağız/çene bölgesi krem (#F3DDBF).
- **Yüz imzası:** gözlerin iç köşesinden ağza inen koyu "gözyaşı" çizgileri, kalın koyu kaşlar,
  kahverengi-turuncu iri gözler, koyu kahve üçgen burun, tepede turuncu perçem.
- **Kulaklar:** yuvarlak, uçları koyu kahve, içi krem.
- **Kıyafet:** lacivert (#2B2D45 civarı) fermuarlı eşofman ceketi, kollarda ve yakada turuncu şerit, turuncu fermuar;
  krem renkli spor ayakkabı.
- **Kuyruk:** turuncu, uçta koyu kahve halkalar.
- **Kişilik:** kendinden emin ama sıcak; "yanındayım, birlikte yaparız" tavrı. Asla alaycı ya da kızgın değil.

## Uygulamadaki pozlar (`mobile/assets/cita/`)
Kodda doğrudan dosya yolu kullanılmaz; `src/components/Mascot.tsx` içindeki `pose` adlarıyla çağrılır.

| `pose` | Dosya | Ne zaman |
|---|---|---|
| `hazir` | `bust-hazir.png` | Varsayılan. Sohbet, karşılama kartları, boş durumlar |
| `avatar` | `avatar.png` | Küçük boyutlar (≤ 40 px): sohbet avatarı, favicon |
| `kararli` | `bust-kararli.png` | Motivasyon, "hadi başlayalım", hedef belirleme |
| `odakli` | `bust-odakli.png` | Kronometre açıkken, çalışma sırasında |
| `dusunuyor` | `bust-dusunuyor.png` | Yapay zekâ cevap hazırlarken ("Çita düşünüyor") |
| `fikir` | `bust-fikir.png` | Öneri / ipucu / kaynak önerisi |
| `kutluyor` | `bust-kutluyor.png` | Görev tamamlandı, rozet kazanıldı, seri arttı |
| `gururlu` | `bust-gururlu.png` | Haftalık hedefe ulaşıldı, olumlu geri bildirim |
| `gozkapali` | `bust-gozkapali.png` | Sakin/gururlu memnuniyet (dinlenme günü, "aferin") |
| `selam` | `full-selam.png` | Karşılama, açılış ekranı, ilk tanışma |
| `gosteriyor` | `full-gosteriyor.png` | "Şuraya bak" — yönlendirme, özellik tanıtımı, satın alma |
| `dusunuyorTam` | `full-dusunuyor.png` | Büyük boş durum: "henüz veri yok, birlikte bakalım" |
| `kutluyorTam` | `full-kutluyor.png` | Büyük kutlama anları (ilk deneme, hafta tamamlandı) |
| `planliyor` | `full-planliyor.png` | Program hazırlama/önizleme, plan önerileri |
| `kosuyor` | `full-kosuyor.png` | Yükleniyor, kronometre, "hızlan" anları |

## Kullanım kuralları
1. Karakter her zaman **şeffaf zeminli PNG** olarak kullanılır; arkasına kutu/çerçeve gerekiyorsa yuvarlak
   ve koyu lacivert olsun, krem/beyaz düz zemin kullanma.
2. Karakteri **germe, döndürme, renk filtresi uygulama**. Ölçek her zaman orantılı.
3. Bir ekranda **en fazla bir büyük** Çita görünür; sohbet avatarları istisna.
4. Duygu mesajla uyumlu olmalı: hata/uyarı anında `kutluyor` kullanma; kötü haberde `hazir` ya da `dusunuyor`.
5. Animasyon: süzülme, zıplama, dokununca sevinme (ifade `kutluyor`'a geçer). Sallama/titreme yok.
6. Yeni poz eklemek: referans sayfasıyla aynı stilde üret → `tools/kes.py` ile şeffaf PNG'ye çevir →
   `mobile/assets/cita/` içine koy → `Mascot.tsx` içindeki `POSES` listesine ekle → bu tabloyu güncelle.

## Uygulama simgesi
`mobile/assets/icon.png` (1024², lacivert zemin + `hazir`) ve Android için `mobile/assets/adaptive-icon.png`
(şeffaf ön plan). Açılış ekranı `full-selam.png`. Not: kaynak yarım boy pozlar ~480 px olduğundan simgede
hafif büyütme var; mağaza yüklemesinden önce aynı pozun 1024 px+ sürümü üretilip simge yeniden oluşturulmalı.
