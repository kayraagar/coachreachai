/**
 * Soru fotoğrafı gönderme (Koç sohbeti ve 'Çita'ya sor' ekranı ortak kullanır).
 * Her fotoğraf sabit bir anahtarla gider; ağ/5xx hatasında aynı anahtarla tekrar
 * denenir → çift hak düşümü olmaz. Kalıcı 4xx hatada yeni fotoğraf yeni anahtar alır.
 */
import { useCallback, useRef, useState } from "react";
import { Alert, Platform } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { randomUUID } from "expo-crypto";
import type { PhotoRequestView } from "@/components/PhotoCard";
import { api, apiUpload, ApiError } from "@/lib/api";

/** Web önizlemede Alert görünmez; tarayıcı uyarısı kullanılır. */
export function notify(msg: string) {
  if (Platform.OS === "web") window.alert(msg);
  else Alert.alert("Çita", msg);
}

export type PhotoQuota = { day: string; limit: number; used: number; tier: string; period?: "total" | "day"; refundsLeft?: number };

export function usePhotoAsk() {
  const [quota, setQuota] = useState<PhotoQuota | null>(null);
  const [sending, setSending] = useState(false);
  const pendingKey = useRef<string | null>(null);

  const loadQuota = useCallback(async () => {
    try {
      const r = await api<{ quota: PhotoQuota }>("/api/cita/photo");
      setQuota(r.quota);
    } catch {
      /* gösterim amaçlı */
    }
  }, []);

  /** Kamera ya da galeri; başarılıysa sonuç kartını döndürür. */
  const ask = useCallback(
    async (camera: boolean): Promise<PhotoRequestView | null> => {
      if (quota && quota.used >= quota.limit) {
        notify(quota.period === "total" ? "Ücretsiz 3 soru hakkını kullandın. Çita+ ile her gün 10 soru sorabilirsin." : "Bugünkü soru fotoğrafı hakkın doldu. Haklar gece yarısı (İstanbul) yenilenir.");
        return null;
      }
      const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        notify("İzin vermeden fotoğraf gönderemezsin. Ayarlardan açabilirsin.");
        return null;
      }
      const res = camera
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.8 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8 });
      if (res.canceled || !res.assets[0]) return null;
      const small = await manipulateAsync(res.assets[0].uri, [{ resize: { width: 1600 } }], { compress: 0.75, format: SaveFormat.JPEG });
      const key = pendingKey.current ?? randomUUID();
      pendingKey.current = key;
      setSending(true);
      try {
        const form = new FormData();
        if (Platform.OS === "web") {
          // Web'de dosya bir blob/data URI'dir; gerçek Blob olarak eklenmeli.
          const blob = await (await fetch(small.uri)).blob();
          form.append("image", new File([blob], "soru.jpg", { type: "image/jpeg" }));
        } else {
          form.append("image", { uri: small.uri, name: "soru.jpg", type: "image/jpeg" } as unknown as Blob);
        }
        const r = await apiUpload<{ request: PhotoRequestView; quota: PhotoQuota }>("/api/cita/photo", form, key);
        pendingKey.current = null;
        setQuota(r.quota);
        return r.request;
      } catch (e) {
        if (e instanceof ApiError && e.code === "ai_consent_required") {
          pendingKey.current = null;
          notify("Fotoğrafla soru çözümü için önce yapay zekâ iznini onaylaman gerekiyor (Çita'ya sor ekranı ya da Profil).");
          return null;
        }
        if (e instanceof ApiError && e.code === "limit") void loadQuota();
        if (e instanceof ApiError && e.status >= 400 && e.status < 500 && e.code !== "processing") pendingKey.current = null;
        notify(e instanceof ApiError ? e.message : "Fotoğraf gönderilemedi. Tekrar denersen hakkın iki kez düşmez.");
        return null;
      } finally {
        setSending(false);
      }
    },
    [quota, loadQuota]
  );

  const remaining = quota ? Math.max(0, quota.limit - quota.used) : null;
  return { quota, remaining, sending, ask, loadQuota };
}
