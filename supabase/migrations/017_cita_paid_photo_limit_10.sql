-- =============================================================================
-- 017 — Ücretli paketlerde soru fotoğrafı hakkı günde 10
-- Yapay zekâ maliyetini sınırlamak için Çita+ ve Bire Bir'de günde 15 → 10.
-- Ücretsiz paket değişmedi: toplam 3 soru (014).
-- Not: Bu değer yönetici panelindeki 'Ayarlar' sayfasından da değiştirilebilir.
-- =============================================================================
insert into public.cita_settings (key, value) values
  ('photo_limits', '{"free": 3, "plus": 10, "bire_bir": 10}')
on conflict (key) do update set value = excluded.value, updated_at = now();
