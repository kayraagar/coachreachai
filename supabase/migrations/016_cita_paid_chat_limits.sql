-- =============================================================================
-- 016 — Ücretli paketlerde günlük sohbet sınırı
-- Çita ile sohbet artık hiçbir pakette sınırsız değil (yapay zekâ maliyeti):
--   * Ücretsiz: toplam 3 mesaj (014)
--   * Çita+: günde 30 mesaj · Bire Bir: günde 50 mesaj (İstanbul günü, gece yarısı yenilenir)
-- Sayaç ve iade mantığı 014'teki cita_reserve_chat / cita_refund_chat ile aynı.
-- =============================================================================
insert into public.cita_settings (key, value) values
  ('chat_limits', '{"free": 3, "plus": 30, "bire_bir": 50}')
on conflict (key) do update set value = excluded.value;
