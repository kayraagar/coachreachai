/**
 * YKS (TYT/AYT/YDT) ve LGS konu listeleri ve sınav tarihleri.
 *
 * Kaynak: basarisiralamalari.com ders bazlı '2027 … Konuları ve Soru Dağılımı'
 * sayfaları ve tahtaapp.com LGS sayfaları (Kasım 2026'da okundu). Bunlar resmî
 * değildir; resmî kapsam ÖSYM/MEB kılavuzlarındadır. Liste, öğrencinin eksik
 * konu seçimi ve programın konu sırası için kullanılır.
 * Ders adları plan.ts'deki ders havuzlarıyla birebir aynıdır.
 */
import type { Track } from "./exams.ts";

export type TopicList = Record<string, string[]>;

export const TYT_TOPICS: TopicList = {
  Türkçe: [
    "Sözcükte Anlam", "Cümlede Anlam", "Paragraf", "Ses Bilgisi", "Yazım Kuralları", "Noktalama İşaretleri",
    "Sözcükte Yapı", "Sözcük Türleri", "Fiiller", "Cümlenin Ögeleri", "Cümle Türleri", "Anlatım Bozukluğu",
  ],
  Matematik: [
    "Temel Kavramlar", "Sayı Basamakları", "Bölme ve Bölünebilme", "EBOB-EKOK", "Rasyonel Sayılar", "Basit Eşitsizlikler",
    "Mutlak Değer", "Üslü Sayılar", "Köklü Sayılar", "Çarpanlara Ayırma", "Oran-Orantı", "Denklem Çözme", "Problemler",
    "Kümeler", "Mantık", "Fonksiyonlar", "Polinomlar", "Permütasyon ve Kombinasyon", "Olasılık", "Veri ve İstatistik",
    "Geometri: Açılar", "Geometri: Üçgenler", "Geometri: Çokgenler", "Geometri: Dörtgenler", "Geometri: Çember ve Daire",
    "Geometri: Analitik Geometri", "Geometri: Dönüşüm Geometrisi", "Geometri: Katı Cisimler",
  ],
  Fizik: [
    "Fizik Bilimine Giriş", "Madde ve Özellikleri", "Hareket ve Kuvvet", "İş, Güç ve Enerji", "Isı, Sıcaklık ve Genleşme",
    "Elektrostatik", "Elektrik ve Manyetizma", "Basınç", "Kaldırma Kuvveti", "Dalgalar", "Optik",
  ],
  Kimya: [
    "Kimya Bilimi", "Atomun Yapısı", "Periyodik Tablo", "Kimyasal Türler Arası Etkileşimler", "Maddenin Hâlleri",
    "Kimyanın Temel Kanunları", "Kimyasal Hesaplamalar", "Karışımlar", "Asit, Baz ve Tuz", "Kimya Her Yerde",
  ],
  Biyoloji: [
    "Canlıların Ortak Özellikleri", "Canlıların Temel Bileşenleri", "Hücre ve Organelleri", "Hücre Zarından Madde Geçişi",
    "Canlıların Sınıflandırılması", "Mitoz ve Eşeysiz Üreme", "Mayoz ve Eşeyli Üreme", "Kalıtım", "Ekosistem Ekolojisi",
    "Güncel Çevre Sorunları",
  ],
  Tarih: [
    "Tarih ve Zaman", "İnsanlığın İlk Dönemleri", "İlk ve Orta Çağlarda Türk Dünyası", "İslam Medeniyetinin Doğuşu",
    "İlk Türk İslam Devletleri", "Beylikten Devlete Osmanlı", "Dünya Gücü Osmanlı", "Değişim Çağında Avrupa ve Osmanlı",
    "Uluslararası İlişkilerde Denge Stratejisi (1774–1914)", "XX. Yüzyıl Başlarında Osmanlı ve Dünya", "Millî Mücadele",
    "Atatürkçülük ve Türk İnkılabı",
  ],
  Coğrafya: [
    "Doğa ve İnsan", "Dünya'nın Şekli ve Hareketleri", "Coğrafi Konum", "Harita Bilgisi", "İklim Bilgisi",
    "İç ve Dış Kuvvetler", "Su, Toprak ve Bitkiler", "Nüfus", "Göç", "Yerleşme", "Ekonomik Faaliyetler",
    "Türkiye'nin Coğrafi Özellikleri", "Bölgeler ve Küresel Etkileşim", "Doğal Afetler ve Çevre",
  ],
  Felsefe: [
    "Felsefenin Konusu", "Bilgi Felsefesi", "Bilim Felsefesi", "Varlık Felsefesi", "Ahlak Felsefesi", "Siyaset Felsefesi",
    "Din Felsefesi", "Sanat Felsefesi",
  ],
  "Din Kültürü": [
    "Bilgi ve İnanç", "Din ve İslam", "İslam ve İbadet", "Gençlik ve Değerler", "Allah–İnsan İlişkisi", "Hz. Muhammed",
    "Vahiy ve Akıl", "İslam Düşüncesinde Yorumlar", "Din, Kültür ve Medeniyet",
  ],
};

export const AYT_TOPICS: TopicList = {
  "Matematik (AYT)": [
    "Temel Kavramlar ve Sayılar", "Problemler", "Kümeler ve Mantık", "Fonksiyonlar", "Polinomlar",
    "İkinci Dereceden Denklemler ve Eşitsizlikler", "Parabol", "Permütasyon ve Kombinasyon", "Binom", "Olasılık",
    "Trigonometri", "Üstel ve Logaritmik Fonksiyonlar", "Diziler", "Limit ve Süreklilik", "Türev", "Belirsiz İntegral",
    "Belirli İntegral",
    "Geometri: Açılar ve Özel Üçgenler", "Geometri: Üçgende Alan ve Benzerlik", "Geometri: Açıortay ve Kenarortay",
    "Geometri: Çokgenler ve Dörtgenler", "Geometri: Çember ve Daire", "Geometri: Noktanın ve Doğrunun Analitiği",
    "Geometri: Çemberin Analitiği", "Geometri: Dönüşüm Geometrisi", "Geometri: Katı Cisimler",
  ],
  "Fizik (AYT)": [
    "Vektörler ve Bağıl Hareket", "Newton'un Hareket Yasaları", "Sabit İvmeli Hareket ve Atışlar", "İş, Güç ve Enerji",
    "İtme ve Momentum", "Tork, Denge ve Kütle Merkezi", "Basit Makineler", "Elektrik Alan ve Potansiyel",
    "Paralel Levhalar ve Sığa", "Manyetik Alan ve Manyetik Kuvvet", "İndüksiyon, Alternatif Akım ve Transformatörler",
    "Çembersel Hareket", "Dönme, Yuvarlanma ve Açısal Momentum", "Kütle Çekim ve Kepler Yasaları", "Basit Harmonik Hareket",
    "Dalga Mekaniği", "Elektromanyetik Dalgalar", "Atom Modelleri ve Atom Fiziği", "Radyoaktivite ve Parçacık Fiziği",
    "Özel Görelilik", "Kara Cisim Işıması, Fotoelektrik ve Compton", "Modern Fiziğin Teknolojideki Uygulamaları",
  ],
  "Kimya (AYT)": [
    "Modern Atom Teorisi", "Gazlar", "Sıvı Çözeltiler ve Çözünürlük", "Kimyasal Tepkimelerde Enerji",
    "Kimyasal Tepkimelerde Hız", "Kimyasal Tepkimelerde Denge", "Asit-Baz Dengesi ve pH", "Çözünürlük Dengesi",
    "Kimya ve Elektrik", "Karbon Kimyasına Giriş", "Organik Bileşikler", "Enerji Kaynakları ve Bilimsel Gelişmeler",
  ],
  "Biyoloji (AYT)": [
    "Sinir Sistemi", "Endokrin Sistem", "Duyu Organları", "Destek ve Hareket Sistemi", "Sindirim Sistemi",
    "Dolaşım ve Bağışıklık Sistemi", "Solunum Sistemi", "Üriner Sistem", "Üreme Sistemi ve Embriyonik Gelişim",
    "Komünite ve Popülasyon Ekolojisi", "Nükleik Asitler ve DNA Eşlenmesi", "Genetik Şifre ve Protein Sentezi",
    "Genetik Mühendisliği ve Biyoteknoloji", "Fotosentez ve Kemosentez", "Hücresel Solunum", "Bitki Biyolojisi",
    "Canlılar ve Çevre (Adaptasyon, Seçilim)",
  ],
  Edebiyat: [
    "Anlam Bilgisi", "Temel Edebiyat Bilgileri ve Edebî Sanatlar", "Şiir Bilgisi", "İslamiyet Öncesi Türk Edebiyatı",
    "Geçiş Dönemi Türk Edebiyatı", "Halk Edebiyatı", "Divan Edebiyatı", "Tanzimat Edebiyatı",
    "Servetifünun ve Fecriati Edebiyatı", "Millî Edebiyat", "Cumhuriyet Dönemi Şiiri", "Cumhuriyet Dönemi Roman ve Hikâyesi",
    "Cumhuriyet Dönemi Tiyatro ve Öğretici Metinler", "Edebiyat Akımları ve Dünya Edebiyatı",
  ],
  "Tarih (AYT)": [
    "Tarih ve Zaman", "İnsanlığın İlk Dönemleri", "İlk ve Orta Çağlarda Türk Dünyası", "İslam Tarihi ve Uygarlığı",
    "İlk Türk İslam Devletleri", "Selçuklu Türkiyesi", "Beylikten Devlete Osmanlı", "Dünya Gücü Osmanlı",
    "Osmanlı Devlet Teşkilatı ve Toplum Düzeni", "Değişim Çağında Avrupa ve Osmanlı",
    "Devrimler Çağında Devlet–Toplum İlişkileri", "Uluslararası İlişkilerde Denge Stratejisi (1774–1914)",
    "XIX–XX. Yüzyılda Sosyoekonomik Hayat", "XX. Yüzyıl Başlarında Osmanlı ve Dünya", "Millî Mücadele",
    "Atatürkçülük ve Türk İnkılabı", "İki Savaş Arası Dönem", "II. Dünya Savaşı Süreci", "II. Dünya Savaşı Sonrası",
    "Toplumsal Devrim Çağı", "XXI. Yüzyılın Eşiğinde Türkiye ve Dünya",
  ],
  "Coğrafya (AYT)": [
    "Ekosistemler ve Biyoçeşitlilik", "Ekstrem Doğa Olayları ve İklim Değişikliği", "Nüfus Politikaları",
    "Şehirler ve Kırsal Yerleşmeler", "Doğal Kaynaklar ve Ekonomi", "Türkiye'de Tarım ve Hayvancılık",
    "Türkiye'de Sanayi, Maden ve Enerji", "Ekonomi, Şehirleşme ve Göç", "İşlevsel Bölgeler ve Kalkınma Projeleri",
    "Hizmet Sektörü, Ulaşım ve Ticaret", "Türkiye'de Turizm", "Kültür Bölgeleri ve Küreselleşme",
    "Uluslararası Örgütler ve Jeopolitik", "Çevre Sorunları ve Sürdürülebilirlik",
  ],
  "Felsefe Grubu (AYT)": [
    "Felsefe: Bilgi, Varlık ve Bilim Felsefesi", "Felsefe: Ahlak, Sanat, Din ve Siyaset Felsefesi",
    "Felsefe: MÖ 6. yy – MS 15. yy Felsefesi", "Felsefe: 15–20. yy Felsefesi",
    "Psikoloji: Psikoloji Bilimi ve Temel Süreçler", "Psikoloji: Öğrenme, Bellek, Düşünme ve Ruh Sağlığı",
    "Sosyoloji: Birey, Toplum ve Toplumsal Yapı", "Sosyoloji: Toplumsal Değişme, Kültür ve Kurumlar",
    "Mantık: Klasik Mantık", "Mantık: Mantık ve Dil, Sembolik Mantık",
  ],
  "Din Kültürü (AYT)": [
    "Allah–İnsan İlişkisi", "Dünya ve Ahiret", "Kur'an'a Göre Hz. Muhammed", "Kur'an'da Bazı Kavramlar ve Mesajlar",
    "İnançla İlgili Meseleler", "İslam ve Bilim", "İslam Kültür ve Medeniyeti", "Anadolu'da İslam",
    "Tasavvufi Yorumlar ve Mezhepler", "Güncel Dinî Meseleler", "Yaşayan Dinler",
  ],
  // YDT: sınav konu değil soru tipi ölçer; liste bilinen soru tiplerinden oluşur.
  "Yabancı Dil (YDT)": [
    "Kelime Bilgisi", "Dil Bilgisi", "Cloze Test", "Cümle Tamamlama", "Çeviri (İngilizce → Türkçe)",
    "Çeviri (Türkçe → İngilizce)", "Okuduğunu Anlama", "Diyalog Tamamlama", "Yakın Anlamlı Cümle",
    "Paragraf Tamamlama", "Anlam Bütünlüğünü Bozan Cümle",
  ],
};

export const LGS_TOPICS: TopicList = {
  Türkçe: [
    "Sözcükte Anlam", "Cümlede Anlam", "Parçada Anlam", "Sözel Mantık ve Görsel Okuma", "Fiilimsiler", "Cümlenin Ögeleri",
    "Cümle Türleri", "Fiillerde Çatı", "Yazım Kuralları", "Noktalama İşaretleri", "Metin Türleri", "Söz Sanatları",
    "Anlatım Bozuklukları",
  ],
  Matematik: [
    "Çarpanlar ve Katlar", "Üslü İfadeler", "Kareköklü İfadeler", "Veri Analizi", "Basit Olayların Olma Olasılığı",
    "Cebirsel İfadeler ve Özdeşlikler", "Doğrusal Denklemler ve Eğim", "Eşitsizlikler", "Üçgenler", "Eşlik ve Benzerlik",
    "Dönüşüm Geometrisi", "Geometrik Cisimler",
  ],
  "Fen Bilimleri": [
    "Mevsimler ve İklim", "DNA ve Genetik Kod", "Basınç", "Madde ve Endüstri", "Basit Makineler",
    "Enerji Dönüşümleri ve Çevre Bilimi", "Elektrik Yükleri ve Elektrik Enerjisi",
  ],
  "T.C. İnkılap Tarihi": [
    "Bir Kahraman Doğuyor", "Millî Uyanış: Bağımsızlık Yolunda Atılan Adımlar", "Millî Bir Destan: Ya İstiklal Ya Ölüm",
    "Atatürkçülük ve Çağdaşlaşan Türkiye", "Demokratikleşme Çabaları", "Atatürk Dönemi Türk Dış Politikası",
    "Atatürk'ün Ölümü ve Sonrası",
  ],
  "Din Kültürü": ["Kader İnancı", "Zekât ve Sadaka", "Din ve Hayat", "Hz. Muhammed'in Örnekliği", "Kur'an-ı Kerim ve Özellikleri"],
  "Yabancı Dil": [
    "Friendship", "Teen Life", "In The Kitchen", "On The Phone", "The Internet", "Adventures", "Tourism", "Chores",
    "Science", "Natural Forces",
  ],
};

/** Bir dersin konu listesi (ders havuzundaki adla). Bilinmeyen ders: boş liste. */
export function topicsFor(track: Track, subject: string): string[] {
  if (track === "LGS") return LGS_TOPICS[subject] ?? [];
  return TYT_TOPICS[subject] ?? AYT_TOPICS[subject] ?? [];
}

/**
 * Resmî sınav tarihleri (ilk oturum günü). YKS: ÖSYM 2027 takvimi (TYT 19 Haziran,
 * AYT/YDT 20 Haziran). LGS: MEB 2027 sınav takvimi (13 Haziran). Bilinmeyen yıllar
 * için son bilinen tarihin bir yıl sonrası tahmin edilir.
 */
export const EXAM_DATES: Record<Track, string[]> = {
  YKS: ["2026-06-20", "2027-06-19"],
  LGS: ["2026-06-14", "2027-06-13"],
};

/** Verilen günden sonraki ilk sınav günü. */
export function nextExamDate(track: Track, from: string): string {
  const known = EXAM_DATES[track].find((d) => d > from);
  if (known) return known;
  let last = EXAM_DATES[track][EXAM_DATES[track].length - 1];
  while (last <= from) last = `${Number(last.slice(0, 4)) + 1}${last.slice(4)}`;
  return last;
}
