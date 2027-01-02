import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import {
  Bell,
  BellOff,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Footprints,
  Gauge,
  GraduationCap,
  ListTodo,
  Plus,
  Search,
  Users,
  X,
} from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BandTitle, GreenBand, IconBox, Panel, Pill, RoundButton, type Tone } from "@/components/agent-ui";
import { DateField } from "@/components/date-field";
import { Alert, Button, Input, T } from "@/components/ui";
import { matchesParcel } from "@/lib/agroid";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { formColumn } from "@/lib/layout";
import { cachedGet } from "@/lib/offline-cache";
import type { CachedParcel } from "@/lib/parcel-cache";
import type { components } from "@/lib/schema";
import { useSession } from "@/lib/session";
import { useSpaceData } from "@/lib/space-data";
import { colors, radius, shadow } from "@/theme";
import { ModalFrame } from "@/components/app-frame";
import { PLANNING_TABS, SegmentTabs } from "@/components/segment-tabs";
import { NAV_CLEARANCE } from "@/lib/layout";

type Item = components["schemas"]["AgendaItem"];

const KINDS = [
  { key: "visit", label: "Visite", Icon: ClipboardCheck, tone: "forest" as Tone },
  { key: "soil", label: "Sol", Icon: Gauge, tone: "warning" as Tone },
  { key: "trace", label: "Tracer", Icon: Footprints, tone: "success" as Tone },
  { key: "meeting", label: "Réunion", Icon: Users, tone: "info" as Tone },
  { key: "training", label: "Formation", Icon: GraduationCap, tone: "info" as Tone },
  { key: "other", label: "Autre", Icon: ListTodo, tone: "neutral" as Tone },
] as const;
const HOURS = [7, 8, 9, 10, 14, 16];
const DAY_NAMES = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** Lundi de la semaine d'une date. */
export function mondayOf(d: Date): Date {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
  return m;
}
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const hhmm = (s: string) => new Date(s).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

/**
 * Agenda de l'agent (lot 19E ; présentation du 02/01/2027) : onglet « Agenda » de Mon programme.
 * La semaine dans la carte verte, la journée en cartes avec l'heure, « Planifier un rendez-vous »
 * (visite d'une parcelle, mesure du sol, réunion…) avec un rappel.
 */
export default function AgendaScreen() {
  const params = useLocalSearchParams<{ parcelle?: string }>();
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { snapshot } = useSpaceData();
  const [week, setWeek] = useState(() => mondayOf(new Date()));
  const [day, setDay] = useState(() => iso(new Date()));
  const [rows, setRows] = useState<Item[] | null>(null);
  const [offline, setOffline] = useState(false);
  const [sheet, setSheet] = useState<"new" | Item | null>(params.parcelle ? "new" : null);

  const load = useCallback(async () => {
    if (!workspace) return;
    try {
      const r = await cachedGet<Item[]>(api, "/api/v1/agenda/", {
        workspace,
        query: { from: iso(week), to: iso(addDays(week, 6)) },
      });
      setRows(r.data);
      setOffline(r.offline);
    } catch (e) {
      if (e instanceof SessionExpiredError) expire();
      else setRows([]);
    }
  }, [workspace, week, expire]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const byDay = useMemo(() => {
    const m: Record<string, Item[]> = {};
    (rows ?? []).forEach((r) => (m[iso(new Date(r.starts_at))] ??= []).push(r));
    return m;
  }, [rows]);

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const list = (byDay[day] ?? []).filter((r) => r.status !== "cancelled");
  const month = week.toLocaleDateString("fr-FR", { month: "short", year: "numeric" });

  const today = iso(new Date());
  const dayLabel = new Date(`${day}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  const range = `${week.getDate()} au ${addDays(week, 6).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`;

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + NAV_CLEARANCE + 24 }}>
        <GreenBand bottom={20}>
          <View style={[formColumn, { width: "100%" }]}>
            <BandTitle
              title="Mon programme"
              subtitle={month}
              onBack={() => (router.canGoBack() ? router.back() : router.replace("/accueil"))}
              right={
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <RoundButton Icon={ChevronLeft} label="Semaine précédente" onPress={() => setWeek(addDays(week, -7))} />
                  <RoundButton Icon={ChevronRight} label="Semaine suivante" onPress={() => setWeek(addDays(week, 7))} />
                </View>
              }
            />
            <View style={{ gap: 14 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <T style={{ color: "#fff", fontSize: 17, fontWeight: "500" }}>Semaine du {range}</T>
                <View style={styles.remind}>
                  <Bell size={14} color={colors.night} strokeWidth={2.2} />
                  <T style={{ fontSize: 12.5, fontWeight: "600", color: colors.night }}>Rappel 1 h avant</T>
                </View>
              </View>
              <View style={styles.week} accessibilityRole="tablist">
                {days.map((d, i) => {
                  const key = iso(d);
                  const on = key === day;
                  const count = (byDay[key] ?? []).filter((r) => r.status !== "cancelled").length;
                  return (
                    <Pressable
                      key={key}
                      onPress={() => setDay(key)}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={`${d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}${count ? `, ${count} rendez-vous` : ""}`}
                      style={[styles.dayBtn, on && { backgroundColor: colors.gold }, !on && key === today && styles.today]}
                    >
                      <T style={{ fontSize: 12, fontWeight: "500", color: on ? colors.night : colors.onForestMuted }}>{DAY_NAMES[i]}</T>
                      <T style={{ fontSize: 20, fontWeight: "600", color: on ? colors.night : "#fff" }}>{d.getDate()}</T>
                      <View style={[styles.dot, { backgroundColor: count ? (on ? colors.night : colors.gold) : "transparent" }]} />
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        </GreenBand>

        <View style={[formColumn, { paddingHorizontal: 18, paddingTop: 14, gap: 12 }]}>
          <SegmentTabs tabs={PLANNING_TABS} active="agenda" />
          {offline ? <Alert tone="warning">Sans réseau : agenda de la dernière mise à jour.</Alert> : null}
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6, marginTop: 4, paddingHorizontal: 4 }}>
            <T style={{ fontSize: 17, fontWeight: "600", color: colors.night }}>{dayLabel.charAt(0).toUpperCase() + dayLabel.slice(1)}</T>
            {list.length ? <T style={{ color: colors.muted, fontSize: 14 }}>· {list.length} rendez-vous</T> : null}
          </View>
          {rows === null ? <ActivityIndicator color={colors.forest} /> : null}
          {rows && list.length === 0 ? (
            <Panel style={{ alignItems: "center", gap: 8, paddingVertical: 26 }}>
              <View style={styles.emptyIcon}>
                <CalendarDays size={30} color={colors.forest} strokeWidth={1.9} />
              </View>
              <T style={{ fontSize: 16.5, fontWeight: "500", textAlign: "center" }}>Rien de prévu ce jour-là</T>
              <T style={{ color: colors.muted, textAlign: "center" }}>Une visite, une mesure du sol, une réunion : planifiez-la avec un rappel.</T>
            </Panel>
          ) : null}
          {list.map((r) => {
            const k = KINDS.find((x) => x.key === r.kind) ?? KINDS[5];
            const done = r.status === "done";
            return (
              <Pressable
                key={r.id}
                onPress={() => setSheet(r)}
                accessibilityRole="button"
                accessibilityLabel={`${hhmm(r.starts_at)}, ${r.title}${done ? ", fait" : ""}`}
                style={({ pressed }) => [styles.item, done && { backgroundColor: "#F7F8F7" }, pressed && { opacity: 0.88 }]}
              >
                <View style={styles.time}>
                  <T style={{ fontSize: 16, fontWeight: "600", color: done ? colors.muted : colors.forest }}>{hhmm(r.starts_at)}</T>
                </View>
                <IconBox Icon={k.Icon} tone={done ? "neutral" : k.tone} size={46} />
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <T style={{ fontSize: 16, fontWeight: "500", color: done ? colors.muted : colors.night, textDecorationLine: done ? "line-through" : "none" }} numberOfLines={2}>
                    {r.title}
                  </T>
                  <T style={{ fontSize: 13.5, color: colors.muted }} numberOfLines={1}>
                    {[k.label, r.parcel?.local_name, r.note].filter(Boolean).join(" · ")}
                  </T>
                </View>
                {done ? <Pill label="Fait" tone="success" Icon={Check} /> : r.remind_before_minutes == null ? <BellOff size={16} color={colors.muted} /> : <ChevronRight size={18} color={colors.muted} />}
              </Pressable>
            );
          })}
          <Pressable
            onPress={() => setSheet("new")}
            accessibilityRole="button"
            style={({ pressed }) => [styles.plan, pressed && { opacity: 0.88 }]}
          >
            <Plus size={22} color={colors.night} strokeWidth={2.4} />
            <T style={{ fontSize: 17, fontWeight: "600", color: colors.night }}>Planifier un rendez-vous</T>
          </Pressable>
        </View>
      </ScrollView>

      <Modal visible={sheet !== null} transparent animationType="slide" onRequestClose={() => setSheet(null)}>
        <ModalFrame>
        <Pressable style={styles.scrim} onPress={() => setSheet(null)} accessibilityLabel="Fermer" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]} accessibilityViewIsModal>
          <View style={styles.grip} />
          {sheet === "new" ? (
            <Planner
              workspace={workspace}
              parcels={snapshot?.parcels ?? []}
              initialParcel={params.parcelle}
              initialDay={day}
              onExpired={expire}
              onDone={async (when) => {
                setSheet(null);
                const d = new Date(when);
                setWeek(mondayOf(d));
                setDay(iso(d));
                await load();
              }}
            />
          ) : sheet ? (
            <ItemSheet
              item={sheet}
              workspace={workspace}
              onExpired={expire}
              onOpenParcel={(id) => {
                setSheet(null);
                router.push(`/parcelles/${id}`);
              }}
              onDone={async () => {
                setSheet(null);
                await load();
              }}
            />
          ) : null}
        </View>
        </ModalFrame>
      </Modal>
    </View>
  );
}

/** Nouvelle entrée : type, parcelle (facultative), jour, heure, rappel. */
function Planner({
  workspace,
  parcels,
  initialParcel,
  initialDay,
  onDone,
  onExpired,
}: {
  workspace: string;
  parcels: CachedParcel[];
  initialParcel?: string;
  initialDay: string;
  onDone: (startsAt: string) => void;
  onExpired: () => void;
}) {
  const [kind, setKind] = useState<string>("visit");
  const [parcel, setParcel] = useState<CachedParcel | null>(() => parcels.find((p) => p.id === initialParcel) ?? null);
  const [query, setQuery] = useState("");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(initialDay < iso(new Date()) ? iso(new Date()) : initialDay);
  const [hour, setHour] = useState(8);
  const [remind, setRemind] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const needsParcel = ["visit", "soil"].includes(kind);
  const found = useMemo(() => (query.trim() ? parcels.filter((p) => matchesParcel(query, p)).slice(0, 5) : []), [parcels, query]);
  const [y, m, d] = date.split("-").map(Number);
  const startsAt = new Date(y ?? 2026, (m ?? 1) - 1, d ?? 1, hour).toISOString();
  const ready = (!needsParcel || parcel) && (kind !== "other" || title.trim());

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await api.request("/api/v1/agenda/", {
        method: "POST",
        workspace,
        body: {
          kind,
          starts_at: startsAt,
          parcel: parcel?.id ?? null,
          title: title.trim(),
          remind_before_minutes: remind ? 60 : null,
        },
      });
      onDone(startsAt);
    } catch (e) {
      if (e instanceof SessionExpiredError) onExpired();
      else if (e instanceof NetworkError) setError("Pas de réseau : planifiez au retour du réseau.");
      else setError(e instanceof ApiError ? e.message : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
      <T style={{ fontSize: 20, fontWeight: "600" }}>Planifier</T>
      <View style={styles.kinds}>
        {KINDS.map((k) => {
          const on = kind === k.key;
          return (
            <Pressable key={k.key} onPress={() => setKind(k.key)} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.kind, on && { backgroundColor: colors.forest }]}>
              <k.Icon size={20} color={on ? "#fff" : colors.forest} />
              <T style={{ fontSize: 12, fontWeight: "600", color: on ? "#fff" : colors.forest }}>{k.label}</T>
            </Pressable>
          );
        })}
      </View>
      {parcel ? (
        <View style={styles.chosen}>
          <Footprints size={20} color={colors.forest} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T style={{ fontWeight: "600" }} numberOfLines={1}>
              {parcel.local_name || parcel.agroid}
            </T>
            <T style={{ fontSize: 12, fontWeight: "600", color: colors.muted }} numberOfLines={1}>
              {parcel.operator_name || parcel.agroid}
            </T>
          </View>
          <Pressable onPress={() => setParcel(null)} accessibilityLabel="Changer de parcelle" hitSlop={8}>
            <X size={18} color={colors.muted} />
          </Pressable>
        </View>
      ) : (
        <View style={{ gap: 6 }}>
          <Input
            icon={<Search size={18} color={colors.muted} />}
            value={query}
            onChangeText={setQuery}
            placeholder={needsParcel ? "Parcelle ou producteur" : "Parcelle (facultatif)"}
            accessibilityLabel="Chercher une parcelle"
            autoCorrect={false}
          />
          {found.map((p) => (
            <Pressable key={p.id} onPress={() => setParcel(p)} accessibilityRole="button" style={styles.found}>
              <T style={{ fontWeight: "600", flex: 1 }} numberOfLines={1}>
                {p.local_name || p.agroid}
              </T>
              <T style={{ fontSize: 12, fontWeight: "600", color: colors.muted }} numberOfLines={1}>
                {p.operator_name}
              </T>
            </Pressable>
          ))}
        </View>
      )}
      {!needsParcel ? <Input value={title} onChangeText={setTitle} placeholder={kind === "other" ? "Titre" : "Titre (facultatif)"} maxLength={160} accessibilityLabel="Titre" /> : null}
      <DateField label="Jour" value={date} onChange={setDate} />
      <View style={styles.hours}>
        {HOURS.map((h) => (
          <Pressable key={h} onPress={() => setHour(h)} accessibilityRole="button" accessibilityState={{ selected: hour === h }} style={[styles.hour, hour === h && { backgroundColor: colors.forest }]}>
            <T style={{ fontWeight: "600", color: hour === h ? "#fff" : colors.ink }}>{`${String(h).padStart(2, "0")}:00`}</T>
          </Pressable>
        ))}
      </View>
      <Pressable onPress={() => setRemind(!remind)} accessibilityRole="switch" accessibilityState={{ checked: remind }} style={styles.switchRow}>
        <Bell size={20} color={colors.leaf} />
        <T style={{ flex: 1, fontWeight: "600" }}>Me rappeler 1 h avant</T>
        <View style={[styles.switch, { backgroundColor: remind ? colors.leaf : colors.lineStrong }]}>
          <View style={[styles.knob, { left: remind ? 24 : 4 }]} />
        </View>
      </Pressable>
      {error ? <Alert>{error}</Alert> : null}
      <Button label="Enregistrer" icon={<Check size={20} color="#fff" />} loading={busy} disabled={!ready || busy} onPress={() => void save()} />
    </ScrollView>
  );
}

/** Entrée existante : ouvrir la parcelle, fait, annuler. */
function ItemSheet({
  item,
  workspace,
  onDone,
  onExpired,
  onOpenParcel,
}: {
  item: Item;
  workspace: string;
  onDone: () => void;
  onExpired: () => void;
  onOpenParcel: (id: string) => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const planned = item.status === "planned";
  async function close(status: "done" | "cancelled") {
    setBusy(status);
    setError(null);
    try {
      await api.request(`/api/v1/agenda/${item.id}/`, { method: "PATCH", workspace, body: { status } });
      onDone();
    } catch (e) {
      if (e instanceof SessionExpiredError) onExpired();
      else setError(e instanceof ApiError || e instanceof NetworkError ? e.message : "Action impossible.");
    } finally {
      setBusy(null);
    }
  }
  return (
    <View style={{ gap: 12 }}>
      <T style={{ fontSize: 20, fontWeight: "600" }}>{item.title}</T>
      <T style={{ fontWeight: "600", color: colors.muted }}>
        {new Date(item.starts_at).toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}
      </T>
      {item.producer?.name ? <Panel style={{ paddingVertical: 10 }}><T style={{ fontWeight: "600" }}>{String(item.producer.name)}</T></Panel> : null}
      {error ? <Alert>{error}</Alert> : null}
      {item.parcel ? <Button label="Ouvrir la parcelle" variant="secondary" onPress={() => onOpenParcel(String(item.parcel?.id))} /> : null}
      {planned ? (
        <>
          <Button label="C'est fait" icon={<Check size={20} color="#fff" />} loading={busy === "done"} disabled={Boolean(busy)} onPress={() => void close("done")} />
          <Button label="Annuler le rendez-vous" variant="ghost" loading={busy === "cancelled"} disabled={Boolean(busy)} onPress={() => void close("cancelled")} />
        </>
      ) : (
        <Pill label={item.status === "done" ? "Fait" : "Annulé"} tone={item.status === "done" ? "success" : "neutral"} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: "row", gap: 6 },
  dayBtn: { flex: 1, height: 76, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.1)", alignItems: "center", justifyContent: "center", gap: 2 },
  today: { borderWidth: 1.5, borderColor: "rgba(255,255,255,0.55)" },
  dot: { width: 6, height: 6, borderRadius: 3 },
  remind: { flexDirection: "row", alignItems: "center", gap: 5, height: 30, borderRadius: 15, backgroundColor: colors.gold, paddingHorizontal: 11 },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  item: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 76, borderRadius: 24, backgroundColor: colors.canvas, paddingHorizontal: 14, paddingVertical: 12, ...shadow.card },
  time: { width: 54, alignItems: "flex-start" },
  plan: { height: 60, borderRadius: 30, backgroundColor: colors.gold, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 6 },
  scrim: { flex: 1, backgroundColor: "rgba(11,25,41,0.45)" },
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, maxHeight: "90%", backgroundColor: colors.surface, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 20, paddingTop: 12 },
  grip: { alignSelf: "center", width: 44, height: 5, borderRadius: 3, backgroundColor: colors.lineStrong, marginBottom: 14 },
  kinds: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  kind: { width: "31.5%", height: 62, borderRadius: radius.lg, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center", gap: 4 },
  chosen: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: radius.lg, backgroundColor: colors.brand50, padding: 12 },
  found: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 14, backgroundColor: colors.canvas, padding: 12 },
  hours: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  hour: { width: "31.5%", height: 44, borderRadius: 14, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center" },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 10, height: 52 },
  switch: { width: 52, height: 32, borderRadius: 16 },
  knob: { position: "absolute", top: 4, width: 24, height: 24, borderRadius: 12, backgroundColor: "#fff" },
});
