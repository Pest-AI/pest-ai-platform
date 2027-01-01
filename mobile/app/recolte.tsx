import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Check, ChevronLeft, Clock, CloudOff, Minus, Plus, Sprout, X } from "lucide-react-native";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RoundButton, bandTitleStyle } from "@/components/agent-ui";
import { CropArt, type CropArtKind } from "@/components/home-art";
import { Alert, T, fontFor } from "@/components/ui";
import { ApiError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { type Pack, todayIso } from "@/lib/itinerary";
import { loadMyFields } from "@/lib/itinerary-data";
import { formColumn } from "@/lib/layout";
import { uuid4 } from "@/lib/local-db";
import { cachedGet } from "@/lib/offline-cache";
import { submit as submitOp, useOutbox } from "@/lib/outbox";
import { cycleTab } from "@/lib/producer-fields";
import { DAY_CHOICES, HARVEST_UNITS, dayIso, formatKg, quantityLabel, stepOf, toKg, unitOf } from "@/lib/producer-harvest";
import type { components } from "@/lib/schema";
import { useSession } from "@/lib/session";
import { colors, shadow, radius } from "@/theme";

type MyHarvest = components["schemas"]["MyHarvest"];

const STATUS = {
  recorded: { label: "Enregistrée", fg: colors.success, bg: colors.brand50, Icon: Check },
  pending: { label: "À confirmer", fg: colors.warning, bg: "#FCEFC7", Icon: Clock },
  rejected: { label: "Pas confirmée", fg: colors.danger, bg: colors.dangerBg, Icon: X },
  queued: { label: "À envoyer", fg: colors.muted, bg: "#EDF1EE", Icon: CloudOff },
} as const;

/**
 * Récolte (lot 20E) : le producteur choisit son champ, compte ses sacs avec de gros boutons + et
 * −, choisit le jour, puis « J'ai récolté ». Champ de son espace : enregistrée tout de suite ;
 * champ suivi par sa coopérative : son agent confirme (ou corrige la quantité pesée). En dessous,
 * ses récoltes. Sans réseau, l'envoi part au retour du réseau.
 */
export default function HarvestScreen() {
  const params = useLocalSearchParams<{ cycle?: string }>();
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { ops } = useOutbox();
  const [pack, setPack] = useState<Pack | null>(null);
  const [rows, setRows] = useState<MyHarvest[] | null>(null);
  const [cycleId, setCycleId] = useState<string | null>(params.cycle ?? null);
  const [unit, setUnit] = useState("bag50");
  const [qty, setQty] = useState(0);
  const [day, setDay] = useState(0);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<"recorded" | "pending" | "queued" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!workspace) return;
    try {
      const [p, h] = await Promise.all([
        loadMyFields(workspace).then((r) => r.pack).catch(() => null),
        cachedGet<MyHarvest[]>(api, "/api/v1/me/harvests/", { workspace }).then((r) => r.data).catch(() => []),
      ]);
      setPack(p);
      setRows(h);
      const open = p?.cycles.filter((c) => c.status === "in_progress") ?? [];
      setCycleId((cur) => cur ?? open[0]?.id ?? p?.cycles[0]?.id ?? null);
    } catch (e) {
      if (e instanceof SessionExpiredError) expire();
    }
  }, [workspace, expire]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const cycles = pack?.cycles ?? [];
  const cycle = cycles.find((c) => c.id === cycleId) ?? null;
  const u = unitOf(unit);
  const kg = toKg(qty, unit);
  const queued = ops.filter((o) => o.entity_type === "my_harvest" && o.status === "pending" && o.workspace === workspace);

  async function send() {
    if (!cycle || kg <= 0) return;
    setBusy(true);
    setError(null);
    try {
      const r = await submitOp(api, {
        workspace: workspace as string,
        entity_type: "my_harvest",
        params: {},
        payload: {
          id: uuid4(),
          cycle: cycle.id,
          harvest_date: dayIso(todayIso(), day),
          quantity_kg: kg.toFixed(2),
          original_quantity: String(qty),
          original_unit: u.original,
          client_created_at: new Date().toISOString(),
        },
        label: `Récolte : ${qty} ${u.short} · ${cycle.crop} · ${cycleTab(cycle)}`,
      });
      const result = r.kind === "applied" ? ((r.result as { status?: string }).status ?? "recorded") : "queued";
      setDone(result === "pending" ? "pending" : result === "queued" ? "queued" : "recorded");
      setQty(0);
      void load();
    } catch (e) {
      if (e instanceof SessionExpiredError) return expire();
      setError(e instanceof ApiError ? e.message : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }} keyboardShouldPersistTaps="handled">
        <View style={[styles.band, { paddingTop: insets.top + 18 }]}>
          <View style={[formColumn, { gap: 16 }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <RoundButton Icon={ChevronLeft} label="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace("/accueil"))} />
              <T style={[bandTitleStyle, { flex: 1 }]} numberOfLines={1} accessibilityRole="header">
                Récolte
              </T>
            </View>
            {cycles.length > 1 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel="Champ">
                {cycles.map((c) => {
                  const on = c.id === cycleId;
                  return (
                    <Pressable key={c.id} onPress={() => setCycleId(c.id)} accessibilityRole="radio" accessibilityState={{ checked: on }} style={[styles.chip, on && styles.chipOn]}>
                      {CROP_ART.has(c.crop_code) ? <CropArt kind={c.crop_code as CropArtKind} size={24} /> : <Sprout size={18} color={on ? colors.night : "#fff"} />}
                      <T style={{ fontWeight: "600", color: on ? colors.night : "#fff" }}>
                        {cycleTab(c)} · {c.crop}
                      </T>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : cycle ? (
              <T style={{ color: colors.onForestMuted, fontWeight: "600" }}>
                {cycleTab(cycle)} · {cycle.crop}
              </T>
            ) : null}
          </View>
        </View>

        <View style={[formColumn, { paddingHorizontal: 18, marginTop: -30, gap: 12 }]}>
          {pack === null && rows === null ? <ActivityIndicator color={colors.forest} style={{ marginTop: 40 }} /> : null}
          {pack && !cycles.length ? (
            <View style={styles.card}>
              <T style={{ fontWeight: "600", color: colors.muted, textAlign: "center" }}>Pas de culture en cours à votre nom. Votre agent peut l&apos;ajouter.</T>
            </View>
          ) : null}

          {cycle ? (
            <View style={styles.card}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel="Unité">
                {HARVEST_UNITS.map((x) => (
                  <Pressable key={x.code} onPress={() => setUnit(x.code)} accessibilityRole="radio" accessibilityState={{ checked: unit === x.code }} style={[styles.pill, unit === x.code && styles.pillOn]}>
                    <T style={{ fontWeight: "600", color: unit === x.code ? "#fff" : colors.forest }}>{x.label}</T>
                  </Pressable>
                ))}
              </View>

              <View style={styles.stepper}>
                <Pressable onPress={() => setQty((q) => Math.max(0, q - stepOf(unit)))} accessibilityRole="button" accessibilityLabel="Moins" style={styles.round}>
                  <Minus size={30} color={colors.forest} strokeWidth={3} />
                </Pressable>
                <View style={{ flex: 1, alignItems: "center" }}>
                  <TextInput
                    value={qty ? String(qty) : ""}
                    onChangeText={(v) => setQty(Math.min(100000, Number(v.replace(/[^\d]/g, "")) || 0))}
                    keyboardType="number-pad"
                    placeholder="0"
                    placeholderTextColor="#C9D6CF"
                    accessibilityLabel={`Quantité en ${u.label.toLowerCase()}`}
                    style={[styles.qty, fontFor("700")]}
                  />
                  <T style={{ fontWeight: "600", color: colors.muted }}>{unit === "kg" ? "kilos" : `${u.short} · ${formatKg(kg)}`}</T>
                </View>
                <Pressable onPress={() => setQty((q) => q + stepOf(unit))} accessibilityRole="button" accessibilityLabel="Plus" style={[styles.round, { backgroundColor: colors.gold }]}>
                  <Plus size={30} color={colors.night} strokeWidth={3} />
                </Pressable>
              </View>

              <View style={{ flexDirection: "row", gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel="Jour de la récolte">
                {DAY_CHOICES.map((d) => (
                  <Pressable key={d.code} onPress={() => setDay(d.code)} accessibilityRole="radio" accessibilityState={{ checked: day === d.code }} style={[styles.pill, { flex: 1, justifyContent: "center" }, day === d.code && styles.pillOn]}>
                    <T style={{ fontWeight: "600", color: day === d.code ? "#fff" : colors.forest }}>{d.label}</T>
                  </Pressable>
                ))}
              </View>

              {!cycle.editable ? (
                <T style={{ fontSize: 13, fontWeight: "500", color: colors.muted, textAlign: "center" }}>Champ suivi par votre coopérative : votre agent confirmera la quantité.</T>
              ) : null}
              {error ? <Alert>{error}</Alert> : null}
              {done ? (
                <View style={[styles.done, { backgroundColor: done === "recorded" ? colors.brand50 : "#FCEFC7" }]} accessibilityLiveRegion="polite">
                  <Check size={20} color={done === "recorded" ? colors.success : colors.warning} strokeWidth={3} />
                  <T style={{ flex: 1, fontWeight: "600", color: done === "recorded" ? colors.success : colors.warning }}>
                    {done === "recorded" ? "Récolte enregistrée." : done === "pending" ? "Récolte envoyée : votre agent va la confirmer." : "Pas de réseau : la récolte partira au retour du réseau."}
                  </T>
                </View>
              ) : null}
              <Pressable onPress={() => void send()} disabled={busy || kg <= 0} accessibilityRole="button" accessibilityState={{ disabled: kg <= 0 }} style={[styles.cta, kg <= 0 && { opacity: 0.45 }]}>
                {busy ? <ActivityIndicator color="#fff" /> : <Check size={22} color="#fff" strokeWidth={3} />}
                <T style={{ color: "#fff", fontSize: 18, fontWeight: "600" }}>J&apos;ai récolté</T>
              </Pressable>
            </View>
          ) : null}

          {queued.length || rows?.length ? <T style={{ fontSize: 17, fontWeight: "600", marginTop: 8 }}>Mes récoltes</T> : null}
          {queued.map((o) => (
            <HarvestRow key={o.id} title={String(o.label ?? "Récolte")} sub={String(o.payload.harvest_date ?? "")} status="queued" />
          ))}
          {rows?.map((r) => (
            <HarvestRow
              key={r.id}
              title={`${quantityLabel(r)} · ${r.crop}`}
              sub={[r.field, new Date(r.harvest_date).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })].join(" · ")}
              status={r.status as keyof typeof STATUS}
              note={r.status === "rejected" ? r.decision_note : ""}
            />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function HarvestRow({ title, sub, status, note }: { title: string; sub: string; status: keyof typeof STATUS; note?: string }) {
  const s = STATUS[status] ?? STATUS.recorded;
  return (
    <View style={styles.row}>
      <View style={[styles.rIcon, { backgroundColor: s.bg }]}>
        <s.Icon size={22} color={s.fg} strokeWidth={2.4} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T style={{ fontSize: 16, fontWeight: "600" }} numberOfLines={1}>
          {title}
        </T>
        <T style={{ fontSize: 13, fontWeight: "500", color: colors.muted }} numberOfLines={1}>
          {sub}
        </T>
        {note ? (
          <T style={{ fontSize: 13, fontWeight: "500", color: colors.danger }} numberOfLines={2}>
            {note}
          </T>
        ) : null}
      </View>
      <T style={{ fontSize: 12, fontWeight: "500", color: s.fg }}>{s.label}</T>
    </View>
  );
}

const CROP_ART = new Set<string>(["rice", "onion", "tomato", "maize", "chili", "cabbage", "potato", "okra", "sweet_potato"]);

const styles = StyleSheet.create({
  band: { backgroundColor: colors.forest, borderBottomLeftRadius: radius.xxl, borderBottomRightRadius: radius.xxl, paddingHorizontal: 20, paddingBottom: 52 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, height: 44, paddingHorizontal: 14, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.12)" },
  chipOn: { backgroundColor: colors.gold },
  card: { borderRadius: 26, backgroundColor: colors.canvas, padding: 16, gap: 14, ...shadow.card },
  pill: { flexDirection: "row", alignItems: "center", height: 44, paddingHorizontal: 14, borderRadius: 999, backgroundColor: colors.brand50 },
  pillOn: { backgroundColor: colors.forest },
  stepper: { flexDirection: "row", alignItems: "center", gap: 12 },
  round: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  qty: { fontSize: 52, color: colors.ink, textAlign: "center", width: "100%", paddingVertical: 0 },
  done: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 18, padding: 12 },
  cta: { height: 64, borderRadius: 22, backgroundColor: colors.forest, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 72, borderRadius: 22, backgroundColor: colors.canvas, padding: 12, ...shadow.card },
  rIcon: { width: 46, height: 46, borderRadius: 16, alignItems: "center", justifyContent: "center" },
});
