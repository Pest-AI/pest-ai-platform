import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { CalendarCheck2, CalendarClock, Check, CircleHelp, Minus, Plus, Scale, Shovel, Sprout, TriangleAlert } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BandTitle, GreenBand } from "@/components/agent-ui";
import { DateField } from "@/components/date-field";
import { ChipPick, Label, TilePick, Toggle } from "@/components/enrolment/kit";
import { CROP_ARTS } from "@/components/enrolment/pilot-crops-step";
import { CardHead, SheetCard } from "@/components/sheet-ui";
import { Alert, T, fontFor } from "@/components/ui";
import { PLANTING_METHODS, SEED_SOURCES, formatKg, shortDate, todayIso } from "@/lib/agriculture";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { type CyclePreview, UNKNOWN_VARIETY, areaBar, cyclePayload, formatHa, haToM2, m2ToHaInput } from "@/lib/cycle-preview";
import { type FieldParcel, loadCropReferentials, loadFieldParcel } from "@/lib/field-data";
import { formColumn } from "@/lib/layout";
import { isLocalRef, submit as submitOp } from "@/lib/outbox";
import type { components } from "@/lib/schema";
import { useSession } from "@/lib/session";
import { colors, radius, shadow } from "@/theme";

type S = components["schemas"];

/** Pas du bouton + / − de la surface : un dixième d'hectare (un casier courant). */
const STEP_HA = 0.1;

/**
 * Démarrer un cycle de culture (J19, refonte 2027) : culture en illustrations, semis, surface en
 * hectares avec la surface encore libre sur la parcelle, prévisions (récolte, rendement) en direct.
 */
export default function NewCycleScreen() {
  const { parcelle } = useLocalSearchParams<{ parcelle: string }>();
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [parcel, setParcel] = useState<FieldParcel | null>(null);
  const [crops, setCrops] = useState<S["Crop"][]>([]);
  const [campaigns, setCampaigns] = useState<S["Campaign"][]>([]);
  const [crop, setCrop] = useState("");
  const [variety, setVariety] = useState("");
  const [unit, setUnit] = useState("");
  const [campaign, setCampaign] = useState("");
  const [sown, setSown] = useState<"yes" | "no" | "">("");
  const [date, setDate] = useState("");
  const [area, setArea] = useState("");
  const [seed, setSeed] = useState("");
  const [planting, setPlanting] = useState("");
  const [previous, setPrevious] = useState("");
  const [shared, setShared] = useState(false);
  // La surface est proposée une fois (tout ce qui est libre) ; ensuite l'agent la règle.
  const [areaTouched, setAreaTouched] = useState(false);
  const [preview, setPreview] = useState<CyclePreview | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!workspace || !parcelle) return;
    Promise.all([loadFieldParcel(api, workspace, parcelle), loadCropReferentials(api, workspace)])
      .then(([p, refs]) => {
        setParcel(p);
        setCrops(refs.crops);
        setCampaigns(refs.campaigns);
        const active = refs.campaigns.find((x) => x.status === "active");
        if (active) setCampaign(active.id);
      })
      .catch((e) =>
        e instanceof SessionExpiredError
          ? expire()
          : setError(e instanceof NetworkError ? "Pas de réseau, et les listes (cultures, campagnes) ne sont pas encore sur le téléphone : ouvrez une fois cet écran avec du réseau." : "Chargement impossible."),
      );
  }, [workspace, parcelle, expire]);

  const varieties = useMemo(() => crops.find((c) => c.code === crop)?.varieties ?? [], [crops, crop]);
  // Lot 22 : seules les spéculations de la campagne choisie (toutes si la campagne n'en a pas).
  const planned = campaigns.find((c) => c.id === campaign)?.crops ?? [];
  const offered = planned.length ? crops.filter((c) => planned.includes(c.code)) : crops;
  const chooseCampaign = (next: string) => {
    setCampaign(next);
    const allowed = campaigns.find((c) => c.id === next)?.crops ?? [];
    if (crop && allowed.length && !allowed.includes(crop)) {
      setCrop("");
      setVariety("");
    }
  };
  const units = (parcel?.units ?? []).filter((u) => u.status === "active");
  const cropName = crops.find((c) => c.code === crop)?.name_fr ?? "";

  // ADR-0012 : un seul corps pour l'envoi et pour les prévisions (date de récolte, surface, rendement).
  const payload = cyclePayload({
    parcel: parcel?.id ?? parcelle ?? "",
    crop,
    variety,
    hasVarieties: varieties.length > 0,
    unit,
    campaign,
    sown,
    date,
    area,
    seed,
    planting,
    previous,
    intercropped: shared,
  });
  // Surface libre visible dès l'ouverture : tant qu'aucune culture n'est choisie, on demande les
  // prévisions avec la première culture proposée et on n'en garde que la surface.
  const probeCrop = crop || offered[0]?.code || "";
  const previewKey = JSON.stringify({ ...payload, declared_crop: probeCrop });
  useEffect(() => {
    // Prévisions avec le réseau seulement, et pour une parcelle déjà envoyée.
    if (!workspace || !probeCrop || !parcel || parcel.pending || isLocalRef(parcel.id)) {
      setPreview(null);
      return;
    }
    let alive = true;
    const timer = setTimeout(() => {
      setPreviewing(true);
      api
        .request<CyclePreview>("/api/v1/crop-cycles/preview/", { method: "POST", workspace, body: JSON.parse(previewKey) })
        .then((r) => alive && setPreview(r))
        .catch(() => alive && setPreview(null))
        .finally(() => alive && setPreviewing(false));
    }, 500);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [workspace, probeCrop, parcel, previewKey]);

  useEffect(() => {
    if (areaTouched || area || !preview?.area.capacity_m2) return;
    const free = Number(preview.area.capacity_m2) - Number(preview.area.used_m2);
    if (free > 0) setArea(m2ToHaInput(free));
  }, [preview, area, areaTouched]);

  const areaM2 = haToM2(area);
  const bar = areaBar(preview?.area, areaM2);
  // Surface de ce cycle : celle saisie, sinon celle que le serveur retient (toute la parcelle).
  const cycleM2 = areaM2 ?? (preview?.area.cycle_m2 != null ? Number(preview.area.cycle_m2) : null);
  const exceeds = !shared && (preview?.area.exceeds ?? false);
  const needsVariety = varieties.length > 0 && !variety;
  const missing = !crop ? "Choisissez la culture." : needsVariety ? "Choisissez la variété." : !sown ? "Dites si le semis est fait." : sown === "yes" && !date ? "Indiquez la date de semis." : exceeds ? "La surface dépasse ce qui est libre." : null;

  if (status !== "signedIn") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const changeArea = (v: string) => {
    setAreaTouched(true);
    setArea(v);
  };
  const stepArea = (delta: number) => {
    const current = areaM2 ?? bar?.freeM2 ?? 0;
    const next = Math.max(current + delta * 10000, STEP_HA * 10000);
    changeArea(m2ToHaInput(next));
  };

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      const sent = await submitOp(api, {
        workspace: workspace as string,
        entity_type: "crop_cycle",
        params: {},
        label: [cropName || crop, parcel?.agroid || parcel?.local_name || "parcelle en attente d'envoi"].join(" · "),
        payload,
      });
      router.replace({
        pathname: "/cycles/[id]",
        params: sent.kind === "applied" ? { id: sent.id, nouveau: "1" } : { id: `@op:${sent.op.id}`, nouveau: "local" },
      });
    } catch (e) {
      if (e instanceof SessionExpiredError) return expire();
      if (e instanceof NetworkError) setError("Pas de réseau : réessayez dès que le réseau revient (vos choix restent à l'écran).");
      else if (e instanceof ApiError && e.status === 403) setError("Votre rôle ne permet pas de démarrer un cycle.");
      else setError(e instanceof ApiError ? e.message : "Une erreur est survenue.");
    } finally {
      setBusy(false);
    }
  }

  const place = parcel ? [parcel.local_name || "Parcelle", parcel.agroid ?? "en attente d'envoi"].join(" · ") : undefined;
  const scope = preview?.area.scope === "unité" || unit ? "l'unité" : "la parcelle";

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.surface }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}>
        <GreenBand bottom={26}>
          <BandTitle title="Nouveau cycle" subtitle={place} onBack={() => router.back()} />

          {/* Surface de la parcelle : ce que les autres cycles occupent, ce cycle, ce qui reste. */}
          <View style={styles.areaHero} accessible accessibilityLabel={bar ? `${formatHa(Math.max(bar.freeM2, 0))} libres sur ${formatHa(bar.capacityM2)}` : "Surface disponible"}>
            <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 12 }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T style={styles.heroLabel}>Surface disponible</T>
                {bar ? (
                  <T style={styles.heroValue}>
                    {formatHa(Math.max(bar.freeM2, 0)).replace(" ha", "")}
                    <T style={styles.heroUnit}>{` ha libres`}</T>
                  </T>
                ) : (
                  <T style={[styles.heroUnit, { marginTop: 6 }]}>{parcel?.pending ? "Connue après l'envoi de la parcelle" : previewing ? "Calcul en cours…" : "Disponible avec le réseau"}</T>
                )}
              </View>
              {bar ? <T style={styles.heroSide}>{`sur ${formatHa(bar.capacityM2)}`}</T> : previewing ? <ActivityIndicator color="#fff" /> : null}
            </View>
            {bar ? (
              <>
                <View style={styles.bar}>
                  {bar.used > 0 ? <View style={[styles.seg, { flex: bar.used, backgroundColor: "rgba(255,255,255,0.35)" }]} /> : null}
                  {bar.cycle > 0 ? <View style={[styles.seg, { flex: bar.cycle, backgroundColor: exceeds ? colors.danger : colors.gold }]} /> : null}
                  {bar.free > 0 ? <View style={[styles.seg, { flex: bar.free, backgroundColor: "rgba(255,255,255,0.12)" }]} /> : null}
                </View>
                <View style={styles.legend}>
                  {bar.used > 0 ? <Legend color="rgba(255,255,255,0.35)" label={`Autres cycles ${formatHa(bar.capacityM2 - bar.freeM2)}`} /> : null}
                  <Legend color={exceeds ? colors.danger : colors.gold} label={`Ce cycle ${cycleM2 !== null ? formatHa(cycleM2) : "—"}`} />
                  <Legend color="rgba(255,255,255,0.12)" border label={`Reste ${formatHa(Math.max(bar.leftM2, 0))}`} />
                </View>
              </>
            ) : null}
          </View>
        </GreenBand>

        <View style={[formColumn, { paddingHorizontal: 18, marginTop: 16, gap: 14 }]}>
          {error ? <Alert>{error}</Alert> : null}

          {/* 1. Culture */}
          <SheetCard>
            <CardHead art="cycle" title="Quelle culture ?" hint={campaigns.length ? "Pour la campagne choisie." : "Aucune campagne ouverte : cycle hors campagne."} />
            {campaigns.length > 1 ? <ChipPick label="Campagne" options={campaigns.map((c) => [c.id, c.name] as const)} value={campaign} onChange={chooseCampaign} height={40} /> : null}
            {campaigns.length === 1 ? (
              <View style={styles.campaign}>
                <CalendarClock size={16} color={colors.forest} strokeWidth={2.2} />
                <T style={{ color: colors.forest, fontWeight: "600", fontSize: 14 }}>{campaigns[0]!.name}</T>
              </View>
            ) : null}
            {offered.length ? (
              <TilePick
                label="Culture"
                options={offered.map((c) => [c.code, c.name_fr, CROP_ARTS[c.code] ?? Sprout] as const)}
                value={crop}
                onChange={(v) => {
                  setCrop(v);
                  setVariety("");
                }}
                columns={3}
                height={108}
                iconSize={44}
                check
              />
            ) : (
              <T style={{ color: colors.muted }}>Chargement des cultures…</T>
            )}
            {varieties.length ? (
              <View style={{ gap: 8 }}>
                <Label>Variété</Label>
                <ChipPick
                  label="Variété"
                  options={[...varieties.map((v) => [v.id, v.name] as const), [UNKNOWN_VARIETY, "Locale / inconnue"] as const]}
                  value={variety}
                  onChange={setVariety}
                  height={40}
                />
                <T style={styles.help}>Elle sert à prévoir la date de récolte et le rendement.</T>
              </View>
            ) : null}
            {units.length ? (
              <View style={{ gap: 8 }}>
                <Label>Unité de culture (facultatif)</Label>
                <ChipPick
                  label="Unité de culture"
                  options={units.map((u) => [u.id, u.pending ? `${u.name || "Unité"} (en attente)` : u.name ? `${u.code} · ${u.name}` : u.code] as const)}
                  value={unit}
                  onChange={setUnit}
                  height={40}
                />
              </View>
            ) : null}
          </SheetCard>

          {/* 2. Semis */}
          <SheetCard>
            <CardHead art="weather" title="Le semis" hint="Fait ou prévu : la récolte en dépend." />
            <TilePick
              label="Semis fait"
              options={[
                ["yes", "Déjà semé", CalendarCheck2],
                ["no", "Pas encore", CalendarClock],
              ]}
              value={sown}
              onChange={(v) => setSown(v)}
              columns={2}
              height={84}
              iconSize={28}
            />
            {sown ? (
              <View style={{ gap: 8 }}>
                <Label>{sown === "yes" ? "Date de semis" : "Semis prévu le (facultatif)"}</Label>
                <DateField label={sown === "yes" ? "Date de semis" : "Date de semis prévue"} value={date} onChange={setDate} max={sown === "yes" ? todayIso() : undefined} />
              </View>
            ) : null}
          </SheetCard>

          {/* 3. Surface en hectares */}
          <SheetCard>
            <CardHead art="units" title="Surface cultivée" hint={`En hectares. Vide : toute ${scope}.`} />
            <View style={styles.stepper}>
              <Pressable onPress={() => stepArea(-STEP_HA)} accessibilityRole="button" accessibilityLabel="Moins un dixième d'hectare" style={({ pressed }) => [styles.stepBtn, pressed && { opacity: 0.8 }]}>
                <Minus size={24} color={colors.forest} strokeWidth={2.4} />
              </Pressable>
              <View style={styles.haBox}>
                <TextInput
                  value={area}
                  onChangeText={(v) => changeArea(v.replace(/[^0-9.,]/g, ""))}
                  keyboardType="decimal-pad"
                  placeholder={bar ? m2ToHaInput(Math.max(bar.freeM2, 0)) : "0"}
                  placeholderTextColor="#B5C2BA"
                  accessibilityLabel="Surface cultivée en hectares"
                  style={[styles.haInput, fontFor("600"), Platform.OS === "web" ? ({ outlineStyle: "none", outlineWidth: 0, borderWidth: 0 } as object) : null, exceeds && { color: colors.danger }]}
                  maxLength={7}
                />
                <T style={styles.haUnit}>ha</T>
              </View>
              <Pressable onPress={() => stepArea(STEP_HA)} accessibilityRole="button" accessibilityLabel="Plus un dixième d'hectare" style={({ pressed }) => [styles.stepBtn, styles.stepPlus, pressed && { opacity: 0.8 }]}>
                <Plus size={24} color={colors.night} strokeWidth={2.4} />
              </Pressable>
            </View>
            {bar ? (
              <View style={styles.quick} accessibilityLabel="Surfaces rapides">
                {bar.freeM2 > 0 ? <QuickChip label={`Tout le libre · ${formatHa(bar.freeM2)}`} on={areaM2 === bar.freeM2} onPress={() => changeArea(m2ToHaInput(bar.freeM2))} /> : null}
                {bar.freeM2 > 0 ? <QuickChip label="La moitié" on={areaM2 !== null && Math.abs(areaM2 - bar.freeM2 / 2) < 100} onPress={() => changeArea(m2ToHaInput(bar.freeM2 / 2))} /> : null}
                {bar.freeM2 < bar.capacityM2 ? <QuickChip label={`Toute ${scope} · ${formatHa(bar.capacityM2)}`} on={areaM2 === bar.capacityM2} onPress={() => changeArea(m2ToHaInput(bar.capacityM2))} /> : null}
              </View>
            ) : null}
            {exceeds && bar ? (
              <View style={styles.warn}>
                <TriangleAlert size={18} color={colors.danger} strokeWidth={2.2} />
                <T style={{ flex: 1, color: colors.danger, fontSize: 14, fontWeight: "500" }}>
                  {`Il reste ${formatHa(Math.max(bar.freeM2, 0))} libres : réduisez la surface, ou indiquez une culture associée.`}
                </T>
              </View>
            ) : bar && areaM2 !== null ? (
              <T style={styles.help}>{`Après ce cycle, il restera ${formatHa(Math.max(bar.leftM2, 0))} libres sur ${scope}.`}</T>
            ) : null}
            <View style={styles.toggleRow}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T style={{ fontSize: 15, fontWeight: "500" }}>Culture associée</T>
                <T style={styles.help}>Elle partage la surface d&apos;un autre cycle en cours.</T>
              </View>
              <Toggle value={shared} onChange={setShared} label="Culture associée" />
            </View>
          </SheetCard>

          {/* 4. Prévisions */}
          {crop && preview ? (
            <SheetCard>
              <CardHead art="report" title="Prévisions" hint="Calculées avant d'enregistrer." right={previewing ? <ActivityIndicator color={colors.forest} size="small" /> : null} />
              <View style={{ flexDirection: "row", gap: 10 }}>
                <Forecast
                  Icon={CalendarClock}
                  value={preview.harvest_forecast.date ? shortDate(preview.harvest_forecast.date) : "—"}
                  label="Récolte vers le"
                  sub={preview.harvest_forecast.date ? `${shortDate(preview.harvest_forecast.date_from)} – ${shortDate(preview.harvest_forecast.date_to)}` : "Indiquez la date de semis"}
                />
                <Forecast
                  Icon={Scale}
                  value={preview.yield_estimate.estimate_kg ? formatKg(preview.yield_estimate.estimate_kg) : "—"}
                  label="Rendement prévu"
                  sub={preview.yield_estimate.estimate_kg ? `${formatKg(preview.yield_estimate.low_kg)} à ${formatKg(preview.yield_estimate.high_kg)}` : "Pas de référence"}
                />
              </View>
              {preview.yield_estimate.estimate_kg ? <T style={styles.help}>{preview.yield_estimate.basis_label}</T> : null}
            </SheetCard>
          ) : null}

          {/* 5. Semence, implantation, saison précédente */}
          <SheetCard>
            <CardHead art="soil" title="Semence et terrain" hint="Facultatif." />
            <View style={{ gap: 8 }}>
              <Label>Implantation</Label>
              <TilePick
                label="Implantation"
                options={(Object.entries(PLANTING_METHODS) as [string, string][]).map(([v, l]) => [v, l, v === "transplanting" ? Shovel : v === "direct_sowing" ? Sprout : CircleHelp] as const)}
                value={planting}
                onChange={(v) => setPlanting(planting === v ? "" : v)}
                columns={3}
                height={80}
                iconSize={24}
              />
            </View>
            <View style={{ gap: 8 }}>
              <Label>Semence</Label>
              <ChipPick label="Semence" options={Object.entries(SEED_SOURCES) as [string, string][]} value={seed} onChange={setSeed} height={40} />
            </View>
            <View style={{ gap: 8 }}>
              <Label>Saison précédente</Label>
              <ChipPick label="Saison précédente" options={[["fallow", "Jachère"], ...crops.map((c) => [c.code, c.name_fr] as [string, string])]} value={previous} onChange={setPrevious} height={40} />
            </View>
          </SheetCard>
        </View>
      </ScrollView>

      {/* Barre d'enregistrement, toujours visible. */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <View style={[formColumn, { gap: 8 }]}>
          <T style={[styles.footerHint, missing && exceeds ? { color: colors.danger } : null]} numberOfLines={1}>
            {missing ?? [cropName, areaM2 !== null ? formatHa(areaM2) : bar ? `toute ${scope}` : null, sown === "yes" && date ? `semé le ${shortDate(date)}` : sown === "no" ? "semis à venir" : null].filter(Boolean).join(" · ")}
          </T>
          <Pressable
            onPress={() => void submit()}
            disabled={Boolean(missing) || !parcel || busy}
            accessibilityRole="button"
            accessibilityState={{ disabled: Boolean(missing) || !parcel || busy, busy }}
            style={({ pressed }) => [styles.save, (Boolean(missing) || !parcel) && { opacity: 0.45 }, pressed && { opacity: 0.85 }]}
          >
            {busy ? <ActivityIndicator color="#fff" /> : <Check size={20} color="#fff" strokeWidth={2.4} />}
            <T style={{ color: "#fff", fontSize: 17, fontWeight: "600" }}>Enregistrer le cycle</T>
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

function Legend({ color, label, border }: { color: string; label: string; border?: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View style={[styles.dot, { backgroundColor: color }, border && { borderWidth: 1, borderColor: "rgba(255,255,255,0.4)" }]} />
      <T style={styles.legendText}>{label}</T>
    </View>
  );
}

function QuickChip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && { opacity: 0.85 }]}>
      <T style={[styles.chipText, on && { color: "#fff" }]}>{label}</T>
    </Pressable>
  );
}

function Forecast({ Icon, value, label, sub }: { Icon: typeof Scale; value: string; label: string; sub: string }) {
  return (
    <View style={styles.forecast}>
      <View style={styles.forecastIcon}>
        <Icon size={20} color={colors.forest} strokeWidth={2} />
      </View>
      <T style={{ color: colors.muted, fontSize: 13 }}>{label}</T>
      <T style={{ fontSize: 20, fontWeight: "600" }} numberOfLines={1}>
        {value}
      </T>
      <T style={{ color: colors.muted, fontSize: 12 }} numberOfLines={2}>
        {sub}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  areaHero: { marginTop: 18, borderRadius: radius.xl, backgroundColor: "rgba(255,255,255,0.08)", borderWidth: 1, borderColor: "rgba(255,255,255,0.14)", padding: 18, gap: 14 },
  heroLabel: { color: colors.onForestMuted, fontSize: 14 },
  heroValue: { color: "#fff", fontSize: 40, fontWeight: "600", lineHeight: 46, marginTop: 2 },
  heroUnit: { color: colors.onForestMuted, fontSize: 17, fontWeight: "400" },
  heroSide: { color: colors.onForestMuted, fontSize: 15, marginBottom: 8 },
  bar: { flexDirection: "row", height: 14, borderRadius: 7, overflow: "hidden", backgroundColor: "rgba(255,255,255,0.12)", gap: 3 },
  seg: { height: 14, borderRadius: 7 },
  legend: { flexDirection: "row", flexWrap: "wrap", columnGap: 14, rowGap: 6 },
  legendText: { color: colors.onForestMuted, fontSize: 12 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  campaign: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", height: 32, paddingHorizontal: 12, borderRadius: 16, backgroundColor: colors.brand50 },
  help: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  stepper: { flexDirection: "row", alignItems: "center", gap: 12 },
  stepBtn: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  stepPlus: { backgroundColor: colors.gold },
  haBox: { flex: 1, height: 72, borderRadius: radius.lg, backgroundColor: colors.surface, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 12 },
  haInput: { minWidth: 60, maxWidth: 150, textAlign: "right", fontSize: 36, fontWeight: "600", color: colors.ink, padding: 0 },
  haUnit: { fontSize: 20, color: colors.muted },
  quick: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { height: 38, paddingHorizontal: 14, borderRadius: 19, backgroundColor: colors.brand50, justifyContent: "center" },
  chipOn: { backgroundColor: colors.forest },
  chipText: { color: colors.forest, fontSize: 14, fontWeight: "500" },
  warn: { flexDirection: "row", alignItems: "flex-start", gap: 8, padding: 12, borderRadius: radius.md, backgroundColor: colors.dangerBg },
  toggleRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  forecast: { flex: 1, minWidth: 0, borderRadius: radius.lg, backgroundColor: colors.surface, padding: 14, gap: 3 },
  forecastIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: colors.canvas, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingTop: 12, paddingHorizontal: 18, ...shadow.card },
  footerHint: { textAlign: "center", color: colors.muted, fontSize: 14 },
  save: { height: 58, borderRadius: 29, backgroundColor: colors.forest, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
});
