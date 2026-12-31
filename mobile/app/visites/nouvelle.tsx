import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import {
  Ban,
  Bird,
  Bug,
  Camera,
  Check,
  CircleCheck,
  ClipboardList,
  CloudUpload,
  Droplets,
  Leaf,
  LeafyGreen,
  Minus,
  Sprout,
  TriangleAlert,
  Waves,
  Worm,
} from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Chips, MultiChips } from "@/components/chips";
import { StepShell } from "@/components/enrolment/step-shell";
import { PhotoStrip } from "@/components/photos";
import { Alert, Button, Card, Input, T } from "@/components/ui";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { confirmAction } from "@/lib/confirm";
import { clearDraft, loadDraft, saveDraft } from "@/lib/enrolment-draft";
import { type FieldParcel, loadFieldParcel } from "@/lib/field-data";
import { useLiveFix } from "@/lib/gps-track";
import { formColumn } from "@/lib/layout";
import { uuid4 } from "@/lib/local-db";
import { cachedGet } from "@/lib/offline-cache";
import { isLocalRef, submit as submitOp } from "@/lib/outbox";
import { type LocalFile, attachmentBody } from "@/lib/photos";
import { useSession } from "@/lib/session";
import type { Paginated } from "@/lib/types";
import { ADVICE, NONE, PROBLEMS, type ProblemTone, type VisitDraft, addAdvice, emptyDraft, fromLegacy, missing, observationsOf, realProblems, toggleProblem } from "@/lib/visit-form";
import { colors, radius } from "@/theme";
import { VISIT_START_ROUTE } from "@/lib/routes";

const STEPS = ["État de la culture", "Problèmes et conseil", "Récapitulatif"] as const;

type Item = { value: string; label: string };
type Refs = {
  observation_types: Item[];
  severities: Item[];
  symptoms: Item[];
  affected_share: Item[];
  stages: Item[];
  general_conditions: Item[];
};
type CycleRow = { id: string; status: string; crop: { name_fr: string }; cultivation_unit: { id: string; code: string } | null };

const pairs = (items: Item[] | undefined) => (items ?? []).map((i) => [i.value, i.label] as const);
const labelOf = (items: Item[] | undefined, v: string) => items?.find((i) => i.value === v)?.label ?? v;

/** Couleurs des tuiles (fond, trait, icône), choisies dans la charte V2. */
const TONE: Record<ProblemTone | "good" | "average" | "poor", { fg: string; bg: string }> = {
  water: { fg: colors.info, bg: colors.infoBg },
  danger: { fg: colors.danger, bg: colors.dangerBg },
  warning: { fg: colors.warning, bg: colors.warningBg },
  leaf: { fg: colors.leaf, bg: colors.brand50 },
  neutral: { fg: colors.muted, bg: colors.subtle },
  good: { fg: colors.leaf, bg: colors.brand50 },
  average: { fg: colors.warning, bg: colors.warningBg },
  poor: { fg: colors.danger, bg: colors.dangerBg },
};
const PROBLEM_ICON: Record<string, LucideIcon> = {
  drought_stress: Droplets,
  leaf_spots: Leaf,
  insects_seen: Bug,
  larvae_seen: Worm,
  weeds: Sprout,
  birds_animals: Bird,
  yellowing: LeafyGreen,
  waterlogging: Waves,
};
const CONDITION_ICON: Record<string, LucideIcon> = { good: CircleCheck, average: Minus, poor: TriangleAlert };

/** Grande tuile à toucher (choix de l'état, d'un problème). */
function Tile({ label, Icon, tone, on, onPress }: { label: string; Icon: LucideIcon; tone: keyof typeof TONE; on: boolean; onPress: () => void }) {
  const c = TONE[tone];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      style={({ pressed }) => [styles.tile, on && { backgroundColor: c.bg, borderColor: c.fg, borderWidth: 2.5 }, pressed && { opacity: 0.85 }]}
    >
      <View style={[styles.tileIcon, { backgroundColor: on ? c.fg : c.bg }]}>
        <Icon size={24} color={on ? "#fff" : c.fg} strokeWidth={2.3} />
      </View>
      <T style={styles.tileLabel} numberOfLines={2}>
        {label}
      </T>
      {on ? (
        <View style={[styles.tileCheck, { backgroundColor: c.fg }]}>
          <Check size={12} color="#fff" strokeWidth={3} />
        </View>
      ) : null}
    </Pressable>
  );
}

/**
 * Visite de terrain (app agent V2, lot 2) : 3 étapes à toucher plutôt qu'à écrire.
 * 1. État de la culture (état, stade, photos) ; 2. problèmes, gravité, photos et conseil ;
 * 3. récapitulatif et envoi. Même format de visite qu'avant pour l'API ; hors ligne, la visite
 * et ses photos partent au retour du réseau.
 */
export default function NewVisitScreen() {
  const { parcelle } = useLocalSearchParams<{ parcelle: string }>();
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [parcel, setParcel] = useState<FieldParcel | null>(null);
  const [cycles, setCycles] = useState<CycleRow[]>([]);
  const [refs, setRefs] = useState<Refs | null>(null);
  const [d, setD] = useState<VisitDraft>(() => emptyDraft(uuid4()));
  const [more, setMore] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ pending: boolean; problems: number; photos: number; warning: string | null } | null>(null);
  const { fix } = useLiveFix(ready && !done && status === "signedIn");
  const draftKey = workspace && parcelle ? `${workspace}:visite:${parcelle}` : null;

  useEffect(() => {
    if (!workspace || !parcelle) return;
    let alive = true;
    void (async () => {
      try {
        const [p, r] = await Promise.all([
          loadFieldParcel(api, workspace, parcelle),
          cachedGet<Refs>(api, "/api/v1/visits/referentials/", { workspace }),
        ]);
        if (!alive) return;
        setParcel(p);
        setRefs(r.data);
        let open: CycleRow[] = [];
        if (!isLocalRef(p.id)) {
          const list = await cachedGet<Paginated<CycleRow>>(api, "/api/v1/crop-cycles/", { workspace, query: { parcel: p.id } }).catch(() => null);
          open = list ? list.data.results.filter((c) => c.status === "in_progress" || c.status === "planned") : [];
          if (alive) setCycles(open);
        }
        const saved = draftKey ? await loadDraft<Record<string, unknown>>(draftKey) : null;
        if (alive && saved) {
          const { meta: _meta, ...rest } = saved;
          setD(fromLegacy(rest, uuid4()));
        } else if (alive && open.length === 1) {
          // Un seul cycle en cours : choisi d'office, une question de moins.
          const only = open[0]!;
          setD((cur) => ({ ...cur, cycle: only.id, unit: only.cultivation_unit?.id ?? "" }));
        }
      } catch (e) {
        if (e instanceof SessionExpiredError) return expire();
        setError(e instanceof NetworkError ? "Pas de réseau, et cette parcelle ou les listes ne sont pas encore sur le téléphone." : "Chargement impossible.");
      } finally {
        if (alive) setReady(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [workspace, parcelle, draftKey, expire]);

  // Brouillon gardé à chaque changement (photos comprises).
  useEffect(() => {
    if (!ready || !draftKey || done) return;
    void saveDraft(draftKey, d, { step: d.step, saved_at: new Date().toISOString(), label: parcel?.agroid ?? "Visite" });
  }, [d, ready, draftKey, done, parcel]);

  const problems = realProblems(d);
  const photoCount = useMemo(() => d.photos.length + (problems.length ? d.problemPhotos.length : 0), [d, problems.length]);

  if (status !== "signedIn") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const update = (patch: Partial<VisitDraft>) => setD((cur) => ({ ...cur, ...patch }));
  const go = (step: number) => {
    setError(null);
    update({ step });
  };
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/accueil"));
  const back = () => (d.step > 0 ? go(d.step - 1) : leave());
  const close = () =>
    confirmAction("Quitter la visite ?", "Votre saisie est gardée sur le téléphone : vous la reprendrez depuis la fiche de la parcelle.", "Quitter", leave);


  async function save() {
    if (!parcel || !workspace) return;
    setBusy(true);
    setError(null);
    const cycle = cycles.find((c) => c.id === d.cycle);
    const observations = observationsOf(d);
    const payload = {
      parcel: parcel.id,
      cultivation_unit: d.unit || null,
      crop_cycle: d.cycle || null,
      started_at: new Date().toISOString(),
      location: fix && fix.accuracy <= 50 ? fix.position : null,
      gps_accuracy_m: fix && fix.accuracy <= 50 ? Number(fix.accuracy.toFixed(2)) : null,
      general_condition: d.condition,
      notes: d.advice.trim(),
      observations,
    };
    const label = `Visite · ${parcel.agroid ?? parcel.local_name ?? "parcelle"}${cycle ? ` · ${cycle.crop.name_fr}` : ""}`;
    try {
      const sent = await submitOp(api, { workspace, entity_type: "visit", params: {}, payload, label });
      const after = `@op:${sent.op.id}`;
      const visitRef = sent.kind === "applied" ? sent.id : after;
      // Photos : envoyées après la visite (elles attendent la visite si elle est en attente).
      let failed = 0;
      const files: [LocalFile, Record<string, string>, string][] = [
        ...(observations.length ? d.problemPhotos.map((p) => [p, { observation: d.obsId }, "photo_symptom"] as [LocalFile, Record<string, string>, string]) : []),
        ...d.photos.map((p) => [p, { visit: visitRef }, "photo_overview"] as [LocalFile, Record<string, string>, string]),
      ];
      let pending = sent.kind !== "applied";
      for (const [file, target, purpose] of files) {
        try {
          const r = await submitOp(api, {
            workspace,
            entity_type: "attachment",
            params: {},
            payload: { ...attachmentBody(file, purpose, target), _after: after },
            label: `Photo · ${parcel.agroid ?? "visite"}`,
          });
          if (r.kind !== "applied") pending = true;
        } catch (e) {
          if (e instanceof SessionExpiredError) throw e;
          failed += 1;
        }
      }
      await clearDraft(draftKey as string);
      setDone({
        pending,
        problems: observations.length ? observations[0]!.symptoms.length : 0,
        photos: files.length - failed,
        warning: failed ? `${failed} photo${failed > 1 ? "s" : ""} refusée${failed > 1 ? "s" : ""} par le serveur (format ou taille).` : null,
      });
    } catch (e) {
      if (e instanceof SessionExpiredError) return expire();
      if (e instanceof NetworkError) setError("Pas de réseau : la visite reste à l'écran. Réessayez.");
      else if (e instanceof ApiError && e.status === 403) setError("Votre rôle ne permet pas d'enregistrer une visite.");
      else setError(e instanceof ApiError ? e.message : "Une erreur est survenue.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: colors.canvas }} contentContainerStyle={[formColumn, { padding: 24, paddingTop: insets.top + 48, gap: 14 }]}>
        <View style={styles.badge}>{done.pending ? <CloudUpload size={34} color={colors.forest} /> : <Check size={36} color={colors.forest} strokeWidth={2.6} />}</View>
        <T style={{ fontSize: 22, fontWeight: "600", textAlign: "center" }}>{done.pending ? "Visite gardée sur le téléphone" : "Visite enregistrée"}</T>
        <T style={{ color: colors.muted, textAlign: "center", fontSize: 15, lineHeight: 22 }}>
          {done.problems ? `${done.problems} problème${done.problems > 1 ? "s" : ""} noté${done.problems > 1 ? "s" : ""}` : "Aucun problème"} · {done.photos} photo{done.photos > 1 ? "s" : ""}
          {done.pending ? "\nPas de réseau : tout partira au retour du réseau." : ""}
        </T>
        {done.warning ? <Alert tone="warning">{done.warning}</Alert> : null}
        <Button label="Retour à ma tournée" onPress={() => router.replace("/accueil")} />
        <Button label="Retour à la fiche de la parcelle" variant="secondary" onPress={leave} />
      </ScrollView>
    );
  }

  const header = parcel ? (
    <View style={styles.parcel}>
      <ClipboardList size={18} color={colors.forest} />
      <T style={{ flex: 1, fontSize: 15, fontWeight: "600" }} numberOfLines={1}>
        {parcel.agroid ?? "Parcelle en attente d'envoi"} · {parcel.local_name || "Parcelle"}
      </T>
    </View>
  ) : null;
  const shell = (step: number, title: string, next: Parameters<typeof StepShell>[0]["next"], children: React.ReactNode, hint?: string) => (
    <StepShell steps={STEPS} kicker="Visite" step={step} title={title} hint={hint} onBack={back} onClose={close} next={next}>
      {header}
      {error ? <Alert>{error}</Alert> : null}
      {children}
    </StepShell>
  );
  const nextOf = (step: number, label: string, onPress: () => void) => {
    const why = missing(d, step);
    return { label, onPress, disabled: Boolean(why), reason: why };
  };

  // Ouvert sans parcelle (raccourci, lien ancien) : on guide au lieu d'attendre une parcelle qui ne viendra pas.
  if (!parcelle)
    return shell(0, "Visite", { label: "Choisir une parcelle", onPress: () => router.replace(VISIT_START_ROUTE) }, <Alert>Ouvrez la fiche de la parcelle à visiter, puis touchez « Visite ».</Alert>);
  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.surface }} />;
  if (!parcel || !refs)
    return shell(0, "Visite", { label: "Retour", onPress: leave }, <Alert>{error ?? "Parcelle introuvable."}</Alert>);

  if (d.step === 0) {
    const units = parcel.units.filter((u) => !u.pending);
    return shell(
      0,
      "Comment est la culture ?",
      nextOf(0, "Suivant", () => go(1)),
      <>
        <View style={styles.tiles}>
          {(refs.general_conditions.length ? refs.general_conditions : [{ value: "good", label: "Bon" }, { value: "average", label: "Moyen" }, { value: "poor", label: "Mauvais" }]).map((c) => (
            <Tile
              key={c.value}
              label={c.label}
              Icon={CONDITION_ICON[c.value] ?? CircleCheck}
              tone={(c.value in TONE ? c.value : "neutral") as keyof typeof TONE}
              on={d.condition === c.value}
              onPress={() => update({ condition: d.condition === c.value ? "" : c.value })}
            />
          ))}
        </View>
        <T style={styles.h}>Stade de la culture</T>
        <Chips label="Stade de la culture" options={pairs(refs.stages)} value={d.stage} onChange={(stage) => update({ stage })} clearable />
        {cycles.length > 1 ? (
          <>
            <T style={styles.h}>Cycle suivi</T>
            <Chips
              label="Cycle suivi"
              options={cycles.map((c) => [c.id, `${c.crop.name_fr}${c.cultivation_unit ? ` · ${c.cultivation_unit.code}` : ""}`] as const)}
              value={d.cycle}
              onChange={(cycle) => update({ cycle, unit: cycles.find((c) => c.id === cycle)?.cultivation_unit?.id ?? d.unit })}
              clearable
            />
          </>
        ) : null}
        {units.length > 1 && !d.cycle ? (
          <>
            <T style={styles.h}>Unité de culture (facultatif)</T>
            <Chips label="Unité de culture" options={units.map((u) => [u.id, u.name ? `${u.code} · ${u.name}` : u.code] as const)} value={d.unit} onChange={(unit) => update({ unit })} clearable />
          </>
        ) : null}
        <View style={styles.hRow}>
          <T style={styles.h}>Photos de la parcelle</T>
          <T style={styles.muted}>{d.photos.length ? `${d.photos.length} photo${d.photos.length > 1 ? "s" : ""}` : "Facultatif"}</T>
        </View>
        <T style={styles.muted}>Depuis un coin, toute la parcelle dans le cadre.</T>
        <PhotoStrip files={d.photos} onChange={(photos) => update({ photos })} />
        <T style={{ color: fix && fix.accuracy <= 50 ? colors.success : colors.muted, fontSize: 13 }}>
          {fix ? `Position de la visite : ± ${Math.round(fix.accuracy)} m` : "Recherche de la position GPS (facultative)…"}
        </T>
      </>,
    );
  }

  if (d.step === 1) {
    const extra = refs.symptoms.filter((s) => !PROBLEMS.some((p) => p.symptom === s.value));
    return shell(
      1,
      "Problèmes constatés",
      nextOf(1, "Suivant", () => go(2)),
      <>
        <T style={styles.muted}>Touchez tout ce que vous voyez. Plusieurs choix possibles.</T>
        <View style={styles.tiles}>
          {PROBLEMS.map((p) => (
            <Tile key={p.key} label={p.label} Icon={PROBLEM_ICON[p.symptom] ?? Leaf} tone={p.tone} on={d.problems.includes(p.symptom)} onPress={() => update({ problems: toggleProblem(d.problems, p.symptom) })} />
          ))}
          <Tile label="Aucun" Icon={Ban} tone="neutral" on={d.problems.includes(NONE)} onPress={() => update({ problems: toggleProblem(d.problems, NONE) })} />
        </View>
        {extra.length ? (
          more || problems.some((c) => extra.some((e) => e.value === c)) ? (
            <MultiChips
              label="Autres symptômes"
              options={pairs(extra)}
              value={problems.filter((c) => extra.some((e) => e.value === c))}
              onChange={(v) => update({ problems: [...problems.filter((c) => PROBLEMS.some((p) => p.symptom === c)), ...v] })}
            />
          ) : (
            <Pressable onPress={() => setMore(true)} accessibilityRole="button" style={styles.moreLink}>
              <T style={{ color: colors.forest, fontSize: 15, fontWeight: "600" }}>Autres symptômes…</T>
            </Pressable>
          )
        ) : null}
        {problems.length ? (
          <>
            {problems.includes("leaf_spots") || problems.includes("insects_seen") || problems.includes("larvae_seen") ? (
              <Pressable
                onPress={() => router.push({ pathname: "/diagnostic/nouveau", params: { parcelle: parcel.id } })}
                accessibilityRole="button"
                style={({ pressed }) => [styles.diag, pressed && { opacity: 0.85 }]}
              >
                <Camera size={20} color={colors.danger} />
                <T style={{ flex: 1, color: colors.danger, fontSize: 14, fontWeight: "600" }}>Faire un diagnostic photo de la plante</T>
              </Pressable>
            ) : null}
            <T style={styles.h}>Gravité</T>
            <Chips label="Gravité" options={pairs(refs.severities)} value={d.severity} onChange={(severity) => update({ severity })} clearable />
            <T style={styles.h}>Part de la parcelle touchée</T>
            <Chips label="Part touchée" options={pairs(refs.affected_share)} value={d.affected_share} onChange={(affected_share) => update({ affected_share })} clearable />
            <View style={styles.hRow}>
              <T style={styles.h}>Photos du problème</T>
              <T style={styles.muted}>Facultatif</T>
            </View>
            <T style={styles.muted}>De près (feuille, insecte), puis la plante entière.</T>
            <PhotoStrip files={d.problemPhotos} onChange={(problemPhotos) => update({ problemPhotos })} />
          </>
        ) : null}
        <T style={styles.h}>Conseil donné au producteur</T>
        <View style={styles.adviceRow}>
          {ADVICE.map((a) => (
            <Pressable key={a} onPress={() => update({ advice: addAdvice(d.advice, a) })} accessibilityRole="button" style={({ pressed }) => [styles.adviceChip, pressed && { opacity: 0.8 }]}>
              <T style={{ color: colors.forest, fontSize: 14, fontWeight: "600" }}>+ {a}</T>
            </Pressable>
          ))}
        </View>
        <Input accessibilityLabel="Conseil donné et remarques" value={d.advice} onChangeText={(advice) => update({ advice })} placeholder="Conseil donné, remarques du producteur…" multiline style={{ minHeight: 76 }} />
      </>,
    );
  }

  const rows: [string, string][] = [
    ["État", d.condition ? labelOf(refs.general_conditions, d.condition) : "Non renseigné"],
    ["Stade", d.stage ? labelOf(refs.stages, d.stage) : "Non renseigné"],
    ...(cycles.find((c) => c.id === d.cycle) ? ([["Cycle", cycles.find((c) => c.id === d.cycle)!.crop.name_fr]] as [string, string][]) : []),
    ["Problèmes", problems.length ? problems.map((c) => PROBLEMS.find((p) => p.symptom === c)?.label ?? labelOf(refs.symptoms, c)).join(", ") : "Aucun"],
    ...(problems.length && d.severity ? ([["Gravité", labelOf(refs.severities, d.severity)]] as [string, string][]) : []),
    ...(problems.length && d.affected_share ? ([["Part touchée", labelOf(refs.affected_share, d.affected_share)]] as [string, string][]) : []),
    ["Photos", photoCount ? `${photoCount} photo${photoCount > 1 ? "s" : ""}` : "Aucune"],
    ["Conseil", d.advice.trim() || "Aucun"],
  ];
  return shell(
    2,
    "Vérifier et terminer",
    { label: "Terminer la visite", icon: <Check size={18} color="#fff" />, onPress: () => void save(), loading: busy },
    <>
      <Card style={{ paddingVertical: 4, paddingHorizontal: 0 }}>
        {rows.map(([k, v], i) => (
          <View key={k} style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: colors.line }]}>
            <T style={styles.rowKey}>{k}</T>
            <T style={styles.rowVal}>{v}</T>
          </View>
        ))}
      </Card>
      <T style={styles.muted}>Sans réseau, la visite et ses photos partiront plus tard, toutes seules.</T>
    </>,
  );
}

const styles = StyleSheet.create({
  h: { fontSize: 17, fontWeight: "600", marginTop: 6 },
  hRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 6 },
  muted: { color: colors.muted, fontSize: 14 },
  parcel: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: radius.md, backgroundColor: colors.brand50 },
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tile: {
    flexBasis: "30%",
    flexGrow: 1,
    minHeight: 112,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.canvas,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 6,
    paddingVertical: 12,
  },
  tileIcon: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
  tileLabel: { fontSize: 14, fontWeight: "600", textAlign: "center" },
  tileCheck: { position: "absolute", top: 8, right: 8, width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  moreLink: { minHeight: 44, justifyContent: "center" },
  diag: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52, borderRadius: 16, backgroundColor: colors.dangerBg, paddingHorizontal: 14 },
  adviceRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  adviceChip: { minHeight: 44, justifyContent: "center", paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.brand100, backgroundColor: colors.brand50 },
  row: { flexDirection: "row", gap: 12, paddingHorizontal: 16, paddingVertical: 13 },
  rowKey: { width: 104, color: colors.muted, fontSize: 14 },
  rowVal: { flex: 1, fontSize: 15, fontWeight: "600", textAlign: "right" },
  badge: { alignSelf: "center", width: 76, height: 76, borderRadius: 38, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
});
