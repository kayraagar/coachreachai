/**
 * Eksik konu seçimi: tanışmadan sonra, ilk haftayı görmeden önce.
 * Her ders için müfredat konuları (@cita/core topics) listelenir; öğrenci eksik
 * olduklarını seçer ya da 'Tümünü seç' ile dersi baştan alır. Seçilen konular
 * programda konu çalışması olarak sınava kadar ders ağırlığına göre yayılır.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { subjectPool, topicsFor, type OnboardingProfile } from "@cita/core";
import { Mascot } from "@/components/Mascot";
import { Appear, haptic } from "@/components/motion";
import { Button, Card, Chip, Loading, Row } from "@/components/ui";
import { loadDraft, saveDraft, type Draft } from "@/lib/draft";
import { colors, fonts, radius, space, type } from "@/lib/theme";

type Sel = Record<string, string[]>;

function SubjectCard({
  subject, topics, picked, open, onToggleOpen, onToggle, onAll,
}: {
  subject: string; topics: string[]; picked: string[]; open: boolean;
  onToggleOpen: () => void; onToggle: (t: string) => void; onAll: () => void;
}) {
  const all = picked.length === topics.length;
  // Kapalıyken seçilenlerin önizlemesi (müfredat sırasıyla).
  const preview = topics.filter((t) => picked.includes(t));
  return (
    <Card glass={false} style={{ paddingVertical: space(3) }}>
      <Row style={{ flexWrap: "nowrap" }}>
        <Pressable onPress={onToggleOpen} style={{ flex: 1 }} accessibilityRole="button" accessibilityState={{ expanded: open }}>
          <Text style={type.h3}>{subject}</Text>
          <Text style={[type.small, { marginTop: 1, color: picked.length ? colors.orangeSoft : colors.muted }]}>
            {picked.length ? `${picked.length}/${topics.length} konu eksik` : `${topics.length} konu · eksik seçilmedi`}
          </Text>
        </Pressable>
        <Pressable
          onPress={onAll}
          accessibilityRole="button"
          style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, borderWidth: 1, borderColor: all ? colors.orange : colors.lineHi, backgroundColor: all ? "rgba(255,122,26,0.18)" : "transparent" }}
        >
          <Text style={{ color: all ? colors.orangeSoft : colors.text, fontFamily: fonts.bold, fontSize: 12 }}>{all ? "✓ Tümü seçili" : "Tümünü seç"}</Text>
        </Pressable>
        <Pressable onPress={onToggleOpen} hitSlop={10} style={{ paddingLeft: 6 }} accessibilityLabel={open ? "Kapat" : "Aç"}>
          <Text style={{ color: colors.muted, fontSize: 16 }}>{open ? "▴" : "▾"}</Text>
        </Pressable>
      </Row>
      {open ? (
        <Row style={{ marginTop: space(3) }}>
          {topics.map((t) => (
            <Chip key={t} label={t} selected={picked.includes(t)} onPress={() => onToggle(t)} />
          ))}
        </Row>
      ) : preview.length ? (
        <Pressable onPress={onToggleOpen}>
          <Text style={[type.small, { marginTop: space(2), color: colors.text }]} numberOfLines={2}>
            {all ? "Tüm konular · baştan çalışılacak" : preview.join(" · ")}
          </Text>
        </Pressable>
      ) : null}
    </Card>
  );
}

export default function Konular() {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [sel, setSel] = useState<Sel>({});
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadDraft().then((d) => {
      if (!d) return router.replace("/tanisma");
      setDraft(d);
      const init: Sel = {};
      for (const t of d.profile.weakTopics ?? []) init[t.subject] = [...(init[t.subject] ?? []), t.topic];
      setSel(init);
    });
  }, []);

  const subjects = useMemo(() => {
    if (!draft) return [];
    const p: OnboardingProfile = { ...draft.profile, weakTopics: [], weakSubjects: [] };
    // Zorlanılan dersler önce, sonra havuz sırası.
    const pool = [...new Set(subjectPool(p).map((w) => w.subject))].filter((s) => topicsFor(p.track, s).length);
    const weak = draft.profile.weakSubjects.filter((s) => pool.includes(s));
    return [...weak, ...pool.filter((s) => !weak.includes(s))];
  }, [draft]);

  // İlk açılışta yalnızca bir kez ilk dersi aç; sonra kullanıcı kapatabilsin.
  const opened = useRef(false);
  useEffect(() => {
    if (subjects.length && !opened.current) {
      opened.current = true;
      setOpen(subjects[0]);
    }
  }, [subjects]);

  if (!draft) return <Loading />;
  const total = Object.values(sel).reduce((s, v) => s + v.length, 0);

  const toggle = (subject: string, t: string) => {
    haptic("tap");
    setSel((s) => {
      const cur = s[subject] ?? [];
      return { ...s, [subject]: cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t] };
    });
  };
  const toggleAll = (subject: string) => {
    haptic("select");
    const topics = topicsFor(draft.profile.track, subject);
    setSel((s) => ({ ...s, [subject]: (s[subject]?.length ?? 0) === topics.length ? [] : [...topics] }));
  };

  const go = async (skip: boolean) => {
    setBusy(true);
    try {
      // Müfredat sırasını koru: seçimler ders içinde konu listesindeki sıraya göre.
      const weakTopics = skip
        ? []
        : subjects.flatMap((s) => topicsFor(draft.profile.track, s).filter((t) => sel[s]?.includes(t)).map((topic) => ({ subject: s, topic })));
      await saveDraft({ ...draft.profile, weakTopics }, draft.startDate);
      router.replace("/hazir");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: "transparent" }}>
      <ScrollView contentContainerStyle={{ padding: space(4), paddingBottom: space(36) }} showsVerticalScrollIndicator={false}>
        <Appear>
          <Row style={{ flexWrap: "nowrap", marginBottom: space(3) }}>
            <Mascot size={84} pose="planliyor" />
            <View style={{ flex: 1 }}>
              <Text style={[type.h1, { fontSize: 24 }]}>Eksik konularını seç</Text>
              <Text style={[type.small, { marginTop: 4 }]}>
                Programı bunlara göre sınava kadar dağıtacağım. Bir derse baştan başlıyorsan 'Tümünü seç'.
              </Text>
            </View>
          </Row>
        </Appear>
        {subjects.map((s) => (
          <SubjectCard
            key={s}
            subject={s}
            topics={topicsFor(draft.profile.track, s)}
            picked={sel[s] ?? []}
            open={open === s}
            onToggleOpen={() => setOpen(open === s ? null : s)}
            onToggle={(t) => toggle(s, t)}
            onAll={() => toggleAll(s)}
          />
        ))}
      </ScrollView>
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: space(4), paddingBottom: space(5), backgroundColor: colors.bg, borderTopWidth: 1, borderColor: colors.lineHi, borderTopLeftRadius: 24, borderTopRightRadius: 24 }}>
        <Button title={total ? `Programımı hazırla · ${total} konu` : "Programımı hazırla"} loading={busy} disabled={!total} onPress={() => go(false)} />
        <Button small kind="ghost" title="Belirgin bir eksiğim yok, geç" onPress={() => go(true)} />
      </View>
    </View>
  );
}
