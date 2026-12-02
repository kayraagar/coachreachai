/**
 * Çita maskotu — resmî karakter (bkz. docs/brand/cita-karakter/README.md).
 * Şeffaf PNG pozlar mobile/assets/cita/ altında. Kodda dosya yolu değil,
 * `pose` adı kullanılır. Eski `mood` değerleri uyumluluk için pozlara eşlenir.
 */
import { Image, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from "react-native";

export const POSES = {
  avatar: require("../../assets/cita/avatar.png"),
  hazir: require("../../assets/cita/bust-hazir.png"),
  kararli: require("../../assets/cita/bust-kararli.png"),
  odakli: require("../../assets/cita/bust-odakli.png"),
  dusunuyor: require("../../assets/cita/bust-dusunuyor.png"),
  fikir: require("../../assets/cita/bust-fikir.png"),
  kutluyor: require("../../assets/cita/bust-kutluyor.png"),
  gururlu: require("../../assets/cita/bust-gururlu.png"),
  gozkapali: require("../../assets/cita/bust-gozkapali.png"),
  selam: require("../../assets/cita/full-selam.png"),
  gosteriyor: require("../../assets/cita/full-gosteriyor.png"),
  dusunuyorTam: require("../../assets/cita/full-dusunuyor.png"),
  kutluyorTam: require("../../assets/cita/full-kutluyor.png"),
  planliyor: require("../../assets/cita/full-planliyor.png"),
  kosuyor: require("../../assets/cita/full-kosuyor.png"),
} satisfies Record<string, ImageSourcePropType>;

export type MascotPose = keyof typeof POSES;
/** Eski API: normal → hazir, happy → kutluyor, focus → odakli. */
export type MascotMood = "normal" | "happy" | "focus";

const MOOD_POSE: Record<MascotMood, MascotPose> = { normal: "hazir", happy: "kutluyor", focus: "odakli" };

/** Küçük boyutta yüz okunsun diye `hazir` yerine kafa odaklı avatar kullanılır. */
export function resolvePose(pose: MascotPose | undefined, mood: MascotMood | undefined, size: number): MascotPose {
  const p = pose ?? MOOD_POSE[mood ?? "normal"];
  return p === "hazir" && size <= 44 ? "avatar" : p;
}

export function Mascot({
  size = 64, mood, pose, style,
}: {
  size?: number; mood?: MascotMood; pose?: MascotPose; style?: StyleProp<ViewStyle>;
}) {
  const p = resolvePose(pose, mood, size);
  return (
    <View style={[{ width: size, height: size, alignItems: "center", justifyContent: "flex-end" }, style]} accessibilityRole="image" accessibilityLabel="Çita">
      <Image source={POSES[p]} style={{ width: size, height: size }} resizeMode="contain" />
    </View>
  );
}

/** Yuvarlak rozet içinde Çita (sohbet avatarı vb.). Yüz rozeti dolduracak şekilde hafif büyütülür. */
export function MascotAvatar({ size = 36, pose = "avatar" }: { size?: number; pose?: MascotPose }) {
  const img = size * 1.18;
  return (
    <View
      style={{
        width: size, height: size, borderRadius: size / 2, overflow: "hidden", alignItems: "center",
        backgroundColor: "rgba(255, 154, 61, 0.16)", borderWidth: 1.5, borderColor: "rgba(255, 181, 71, 0.55)",
      }}
      accessibilityRole="image"
      accessibilityLabel="Çita"
    >
      <Image source={POSES[pose === "hazir" ? "avatar" : pose]} style={{ width: img, height: img, marginTop: size * 0.02 }} resizeMode="contain" />
    </View>
  );
}
