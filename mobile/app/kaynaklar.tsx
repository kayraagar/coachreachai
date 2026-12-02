/**
 * Kaynak önerileri: soru bankaları, branş denemeleri ve genel denemeler (TYT/AYT/LGS).
 * Katalog (resources tablosu) web'deki öneri rehberlerinden derlendi; öneri kaynağı
 * veritabanında (url) saklanır ama öğrenciye gösterilmez. Dersler öğrencinin programındaki derslerdir.
 */
import { useEffect, useMemo, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { subjectPool, LGS_TOPICS, TYT_TOPICS } from "@cita/core";
import { Mascot } from "@/components/Mascot";
import { Appear } from "@/components/motion";
import { Card, Chip, Loading, Row } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { loadPlanInputs } from "@/lib/data";
import { supabase } from "@/lib/supabase";
import { colors, fonts, radius, space, type } from "@/lib/theme";

type Res = { id: string; exam_part: string | null; subject: string; level: string; type: string; title: string; source_name: string; notes: string; url: string | null };
type Tab = "soru" | "brans" | "genel";
const TABS: [Tab, string][] = [["soru", "Soru bankası"], ["brans", "Branş denemesi"], ["genel", "Genel deneme"]];
const LEVEL_TONE: Record<string, string> = { başlangıç: colors.success, orta: colors.cyan, ileri: colors.violet, tümü: colors.muted };
const LEVEL_ORDER: Record<string, number> = { başlangıç: 0, orta: 1, ileri: 2, tümü: 3 };

function Item({ r }: { r: Res }) {
  return (
    <Card glass={false} style={{ marginBottom: space(2), paddingVertical: space(3) }}>
      <Row style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
        <View style={{ flex: 1 }}>
          <Text style={[type.h3, { fontSize: 15.5 }]}>{r.title}</Text>
          {r.notes ? <Text style={[type.small, { marginTop: 2 }]}>{r.notes}</Text> : null}
        </View>
        <View style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: LEVEL_TONE[r.level] ?? colors.muted, paddingHorizontal: 8, paddingVertical: 2 }}>
          <Text style={{ color: LEVEL_TONE[r.level] ?? colors.muted, fontFamily: fonts.bold, fontSize: 11 }}>{r.level === "tümü" ? "her seviye" : r.level}</Text>
        </View>
      </Row>
    </Card>
  );
}

export default function Kaynaklar() {
  const { profile } = useAuth();
  const track = profile?.track === "LGS" ? "LGS" : "YKS";
  const [rows, setRows] = useState<Res[] | null>(null);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [tab, setTab] = useState<Tab>("soru");
  const [subject, setSubject] = useState<string | null>(null);

  useEffect(() => {
    void supabase
      .from("resources")
      .select("id, exam_part, subject, level, type, title, source_name, notes, url")
      .eq("exam", track)
      .eq("approved", true)
      .then(({ data }) => setRows((data as Res[]) ?? []));
    void loadPlanInputs().then((inp) => {
      const list = inp ? [...new Set(subjectPool(inp.profile).map((w) => w.subject))] : Object.keys(track === "LGS" ? LGS_TOPICS : TYT_TOPICS);
      setSubjects(list);
      setSubject((s) => s ?? list[0] ?? null);
    });
  }, [track]);

  const shown = useMemo(() => {
    if (!rows) return [];
    const list =
      tab === "genel"
        ? rows.filter((r) => r.type === "deneme" && r.subject === "Genel")
        : rows.filter((r) => (tab === "soru" ? r.type === "soru bankası" : r.type === "deneme" && r.subject !== "Genel") && r.subject === subject);
    return list.sort((a, b) => (a.exam_part ?? "").localeCompare(b.exam_part ?? "") || (LEVEL_ORDER[a.level] ?? 9) - (LEVEL_ORDER[b.level] ?? 9));
  }, [rows, tab, subject]);

  if (!rows) return <Loading />;
  const parts = tab === "genel" ? [...new Set(shown.map((r) => r.exam_part ?? ""))] : [""];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: "transparent" }} contentContainerStyle={{ padding: space(4), paddingBottom: space(12) }} showsVerticalScrollIndicator={false}>
      <Appear>
        <Row style={{ flexWrap: "nowrap", marginBottom: space(3) }}>
          <Mascot size={78} pose="gosteriyor" />
          <View style={{ flex: 1 }}>
            <Text style={[type.h1, { fontSize: 24 }]}>Kaynak önerileri</Text>
            <Text style={[type.small, { marginTop: 4 }]}>
              Ders başına bir ana kaynak yeter; seviyene uygun olanı seç.
            </Text>
          </View>
        </Row>
      </Appear>
      <Row style={{ marginBottom: space(3) }}>
        {TABS.map(([k, l]) => <Chip key={k} label={l} selected={tab === k} onPress={() => setTab(k)} />)}
      </Row>
      {tab !== "genel" ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: space(3) }} contentContainerStyle={{ gap: space(2) }}>
          {subjects.map((s) => <Chip key={s} label={s} selected={subject === s} onPress={() => setSubject(s)} />)}
        </ScrollView>
      ) : null}
      {parts.map((part) => (
        <View key={part}>
          {part ? <Text style={[type.label, { marginBottom: space(2), marginTop: space(1) }]}>{part} denemeleri</Text> : null}
          {shown.filter((r) => !part || r.exam_part === part).map((r) => <Item key={r.id} r={r} />)}
        </View>
      ))}
      {!shown.length ? (
        <Card glass={false}>
          <Text style={type.body}>
            {tab === "brans" ? "Bu ders için henüz branş denemesi önerimiz yok; genel denemelere ya da soru bankalarına bak." : "Bu ders için henüz öneri yok. Ekip kataloğu genişletiyor."}
          </Text>
        </Card>
      ) : null}
      <Text style={[type.small, { marginTop: space(3), fontSize: 11 }]}>
        Satın almadan önce güncel baskıyı kontrol et.
      </Text>
    </ScrollView>
  );
}
