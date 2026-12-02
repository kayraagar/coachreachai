import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { addDays, istanbulDate, weekdayName } from "@cita/core";
import { Button, Card, CheckBox, Chip, ErrorText, Field, ProgressBar, Row, Stagger } from "@/components/ui";
import { LiveMascot } from "@/components/LiveMascot";
import { Mascot } from "@/components/Mascot";
import { AnimatedCount, Celebration, type CelebrationInfo } from "@/components/Celebration";
import { Appear, haptic } from "@/components/motion";
import { addStudyTime, addWeek, firstPlanDate, startTimer, stopTimer, thisWeek, toggleTask, useWeek, type PlanItem } from "@/lib/data";
import { router } from "expo-router";
import { useAuth } from "@/lib/auth";
import { notify } from "@/lib/photoAsk";
import { colors, fonts, radius, space, type } from "@/lib/theme";

function Elapsed({ since }: { since: string }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const s = Math.max(0, Math.floor((now - new Date(since).getTime()) / 1000));
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return <Text style={[type.h1, { fontSize: 36, color: colors.orangeSoft, fontVariant: ["tabular-nums"] }]}>{mm}:{ss}</Text>;
}

export default function Program() {
  const [start, setStart] = useState(thisWeek());
  const { tier } = useAuth();
  const [firstDate, setFirstDate] = useState<string | null | undefined>(undefined);
  const [building, setBuilding] = useState(false);
  useEffect(() => {
    void firstPlanDate().then(setFirstDate, () => setFirstDate(null));
  }, []);
  const { items, open, minutes, target, loading, error, reload } = useWeek(start);
  const [manual, setManual] = useState("");
  // İşaretleme anında görünsün (kutlama animasyonu beklemesin); sunucu yanıtı gelince gerçek değer geçerli olur.
  const [optimistic, setOptimistic] = useState<Record<string, boolean>>({});
  const isDone = (i: PlanItem) => optimistic[i.id] ?? i.completed;
  const today = istanbulDate();
  const [party, setParty] = useState<CelebrationInfo | null>(null);
  const partyId = useRef(0);
  const closeParty = useCallback(() => setParty(null), []);

  /** Tamamlanan görev için kutlama; günün son görevi ise 'Bugünü bitirdin!'. Süre rozeti yalnızca kronometre süresidir. */
  const celebrate = (item: PlanItem, minutesSpent?: number | null) => {
    const doneAfter = items.filter((i) => i.id === item.id || isDone(i)).length;
    const day = items.filter((i) => i.plan_date === item.plan_date);
    const dayDone = day.every((i) => i.id === item.id || isDone(i));
    setParty({ id: ++partyId.current, title: item.title, minutes: minutesSpent ?? null, dayDone, done: doneAfter, total: items.length });
  };

  const act = async (fn: () => Promise<unknown>): Promise<boolean> => {
    try {
      await fn();
      await reload();
      return true;
    } catch (e) {
      notify(e instanceof Error ? e.message : "İşlem tamamlanamadı.");
      return false;
    }
  };

  // İlk programın kapsadığı 7 günden sonraki boş haftalar: ücretsizde kilitli, ücretlide oluşturulabilir.
  const afterFirst = !!firstDate && start > addDays(firstDate, 6);
  const lockedWeek = !loading && items.length === 0 && afterFirst && tier === "free";
  const openItem = open?.plan_item_id ? items.find((i) => i.id === open.plan_item_id) : null;
  const done = items.filter(isDone).length;

  const toggle = (item: PlanItem) => {
    const next = !isDone(item);
    if (!next) haptic("tap");
    else celebrate(item);
    setOptimistic((o) => ({ ...o, [item.id]: next }));
    void act(() => toggleTask(item)).finally(() =>
      setOptimistic((o) => {
        const { [item.id]: _, ...rest } = o;
        return rest;
      })
    );
  };

  return (
    <View style={{ flex: 1 }}>
    <ScrollView style={{ flex: 1, backgroundColor: "transparent" }} contentContainerStyle={{ padding: space(4), paddingBottom: space(12) }} refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.orange} />}>
      <Stagger>
      <Pressable onPress={() => router.push("/donem")} accessibilityRole="button" style={{ marginBottom: space(3) }}>
        <Card style={{ flexDirection: "row", alignItems: "center", gap: space(3), marginBottom: 0, paddingVertical: space(3) }}>
          <Text style={{ fontSize: 22 }}>🗓️</Text>
          <View style={{ flex: 1 }}>
            <Text style={type.h3}>Sınava kadar planın</Text>
            <Text style={type.small}>Fazlar ve hafta hafta konular{tier === "free" ? " · Çita+" : ""}</Text>
          </View>
          <Text style={{ color: colors.orangeSoft, fontFamily: fonts.bold }}>→</Text>
        </Card>
      </Pressable>
      <Pressable onPress={() => router.push("/kaynaklar")} accessibilityRole="button" style={{ marginBottom: space(3) }}>
        <Card style={{ flexDirection: "row", alignItems: "center", gap: space(3), marginBottom: 0, paddingVertical: space(3) }}>
          <Text style={{ fontSize: 22 }}>📚</Text>
          <View style={{ flex: 1 }}>
            <Text style={type.h3}>Kaynak önerileri</Text>
            <Text style={type.small}>Soru bankaları, branş ve genel denemeler</Text>
          </View>
          <Text style={{ color: colors.orangeSoft, fontFamily: fonts.bold }}>→</Text>
        </Card>
      </Pressable>
      <Row style={{ justifyContent: "space-between", flexWrap: "nowrap" }}>
        <Chip label="‹" onPress={() => setStart(addDays(start, -7))} />
        <Text style={type.h3}>{start === thisWeek() ? "Bu hafta" : `${start} haftası`}</Text>
        <Chip label="›" onPress={() => setStart(addDays(start, 7))} />
      </Row>

      <Card style={{ marginTop: space(3) }}>
        <Row style={{ justifyContent: "space-between" }}>
          <View>
            <Text style={type.label}>Haftalık hedef</Text>
            <View style={{ marginTop: 2 }}>
              <AnimatedCount value={minutes} style={type.h1} suffix={` / ${target ?? "—"} dk`} />
            </View>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={type.label}>Görev</Text>
            <View style={{ marginTop: 2 }}>
              <AnimatedCount value={done} style={type.h1} suffix={` / ${items.length}`} />
            </View>
          </View>
        </Row>
        {target ? (
          <View style={{ marginTop: space(3) }}>
            <ProgressBar value={minutes / target} />
          </View>
        ) : null}
      </Card>
      </Stagger>

      {open ? (
        <Card accent>
          <Row>
            <LiveMascot size={60} pose="odakli" bounce />
            <View style={{ flex: 1 }}>
              <Text style={type.small}>Kronometre açık{openItem ? ` · ${openItem.title}` : ""}</Text>
              <Elapsed since={open.started_at} />
            </View>
          </Row>
          <Row>
            {openItem && (
              <Button
                small
                title="Bitir ve görevi tamamla"
                onPress={() => {
                  let spent = 0; // sunucunun kaydettiği gerçek süre (dakika)
                  void act(async () => {
                    spent = (await stopTimer(open.id, true)).minutes;
                  }).then((ok) => ok && celebrate(openItem, spent > 0 ? spent : null));
                }}
              />
            )}
            <Button small kind="secondary" title="Bitir" onPress={() => act(() => stopTimer(open.id, false))} />
          </Row>
        </Card>
      ) : (
        <Button small kind="secondary" title="Serbest çalışma kronometresi başlat" onPress={() => act(() => startTimer(null))} />
      )}

      {error ? <ErrorText>{error}</ErrorText> : null}
      {!loading && items.length === 0 ? (
        (() => {
          const reachable = start <= addDays(today, 14);
          if (lockedWeek) {
            return (
              <Card accent style={{ alignItems: "center", gap: space(2) }}>
                <Mascot size={96} pose="kararli" />
                <Text style={[type.h3, { textAlign: "center" }]}>Ücretsiz pakette ilk haftan vardı</Text>
                <Text style={[type.small, { textAlign: "center" }]}>Çita+ ile her hafta seviyene ve boş zamanına göre yeni programın hazır olur.</Text>
                <Button title="Çita+ ile devam et" onPress={() => router.push("/uyelik")} />
              </Card>
            );
          }
          if (afterFirst && reachable) {
            return (
              <Card style={{ alignItems: "center", gap: space(2) }}>
                <Mascot size={96} pose="planliyor" />
                <Text style={[type.h3, { textAlign: "center" }]}>Bu haftanın programı hazır değil</Text>
                <Text style={[type.small, { textAlign: "center" }]}>Hedefine ve boş zamanına göre yeni haftanı oluşturayım.</Text>
                <Button
                  title="Haftanın programını oluştur"
                  loading={building}
                  onPress={() => {
                    setBuilding(true);
                    void act(() => addWeek(start)).finally(() => setBuilding(false));
                  }}
                />
              </Card>
            );
          }
          return (
            <Card style={{ flexDirection: "row", alignItems: "center", gap: space(3) }}>
              <Mascot size={84} pose="planliyor" />
              <Text style={[type.body, { flex: 1 }]}>Bu hafta için program yok. Koç sekmesinde Çita&apos;ya 'Bugün 60 dakikam var' gibi yazarak görev önerisi alabilirsin.</Text>
            </Card>
          );
        })()
      ) : null}

      {lockedWeek ? null : Array.from({ length: 7 }, (_, d) => {
        const date = addDays(start, d);
        const day = items.filter((i) => i.plan_date === date);
        return (
          <View key={date} style={{ marginTop: space(3) }}>
            <Row style={{ flexWrap: "nowrap" }}>
              <Text style={[type.h3, date === today && { color: colors.orangeSoft }]}>{weekdayName(date)}</Text>
              {date === today ? (
                <View style={{ backgroundColor: "rgba(255,122,26,0.18)", borderColor: "rgba(255,122,26,0.5)", borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 1 }}>
                  <Text style={{ color: colors.orangeSoft, fontFamily: fonts.bold, fontSize: 11 }}>BUGÜN</Text>
                </View>
              ) : null}
              {day.length ? <Text style={[type.small, { marginLeft: "auto" }]}>{day.filter(isDone).length}/{day.length}</Text> : null}
            </Row>
            {day.length === 0 ? <Text style={[type.small, { marginTop: 4 }]}>🌙 Dinlenme günü</Text> : null}
            {day.map((item: PlanItem, idx: number) => (
              <Appear key={item.id} delay={idx * 60}>
              <Pressable onPress={() => toggle(item)} accessibilityRole="checkbox" accessibilityState={{ checked: isDone(item) }}>
                <Card style={{ marginTop: space(2), marginBottom: 0, opacity: isDone(item) ? 0.62 : 1 }}>
                  <Row style={{ flexWrap: "nowrap" }}>
                    <CheckBox checked={isDone(item)} />
                    <Text style={[type.body, { flex: 1, textDecorationLine: isDone(item) ? "line-through" : "none" }]}>{item.title}</Text>
                    <Text style={type.small}>
                      {item.actual_minutes ? `${item.actual_minutes}/` : ""}
                      {item.planned_minutes ?? "—"} dk
                    </Text>
                  </Row>
                  {!isDone(item) && !open ? (
                    <Pressable onPress={() => act(() => startTimer(item))} hitSlop={6} style={{ marginTop: space(2), marginLeft: 34 }}>
                      <Text style={{ color: colors.orangeSoft, fontFamily: fonts.semibold, fontSize: 13 }}>▶  Kronometreyle başla</Text>
                    </Pressable>
                  ) : null}
                </Card>
              </Pressable>
              </Appear>
            ))}
          </View>
        );
      })}

      <Card style={{ marginTop: space(4) }}>
        <Text style={type.h3}>Bugün kronometresiz çalıştın mı?</Text>
        <Row>
          <View style={{ flex: 1 }}>
            <Field value={manual} onChangeText={setManual} placeholder="Dakika" keyboardType="number-pad" />
          </View>
          <Button
            small
            title="Ekle"
            disabled={!(Number(manual) > 0 && Number(manual) <= 720)}
            onPress={() => act(async () => {
              await addStudyTime(Math.round(Number(manual)));
              setManual("");
            })}
          />
        </Row>
      </Card>
    </ScrollView>
    <Celebration info={party} onClose={closeParty} />
    </View>
  );
}
