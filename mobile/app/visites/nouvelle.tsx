import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { Check, ClipboardList, CloudUpload, Pencil, Plus, Trash2 } from "lucide-react-native";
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
import { colors, radius } from "@/theme";
import { VISIT_START_ROUTE } from "@/lib/routes";

const STEPS = ["Contexte", "Observations", "Photos", "Récapitulatif"] as const;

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

type ObsDraft = {
  id: string;
  observation_type: string;
  symptoms: string[];
  severity: string;
  affected_share: string;
  description: string;
  photos: LocalFile[];
};
type Draft = {
  step: number;
  unit: string;
  cycle: string;
  stage: string;
  condition: string;
  notes: string;
  observations: ObsDraft[];
  photos: LocalFile[];
};
const EMPTY: Draft = { step: 0, unit: "", cycle: "", stage: "", condition: "", notes: "", observations: [], photos: [] };
const newObservation = (): ObsDraft => ({
  id: uuid4(),
  observation_type: "plant_health",
  symptoms: [],
  severity: "",
  affected_share: "",
  description: "",
  photos: [],
});
const pairs = (items: Item[] | undefined) => (items ?? []).map((i) => [i.value, i.label] as const);
const labelOf = (items: Item[] | undefined, v: string) => items?.find((i) => i.value === v)?.label ?? v;

/** Visite de terrain (J21) : contexte, observations avec photos, photos générales, envoi. */
export default function NewVisitScreen() {
  const { parcelle } = useLocalSearchParams<{ parcelle: string }>();
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [parcel, setParcel] = useState<FieldParcel | null>(null);
  const [cycles, setCycles] = useState<CycleRow[]>([]);
  const [refs, setRefs] = useState<Refs | null>(null);
  const [d, setD] = useState<Draft>(EMPTY);
  const [editing, setEditing] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ pending: boolean; observations: number; photos: number; warning: string | null } | null>(null);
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
        if (!isLocalRef(p.id)) {
          const list = await cachedGet<Paginated<CycleRow>>(api, "/api/v1/crop-cycles/", { workspace, query: { parcel: p.id } }).catch(() => null);
          if (alive && list) setCycles(list.data.results.filter((c) => c.status === "in_progress" || c.status === "planned"));
        }
        const saved = draftKey ? await loadDraft<Draft>(draftKey) : null;
        if (alive && saved) {
          const { meta: _meta, ...rest } = saved;
          setD({ ...EMPTY, ...rest });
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

  const photoCount = useMemo(() => d.photos.length + d.observations.reduce((n, o) => n + o.photos.length, 0), [d]);

  if (status !== "signedIn") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const update = (patch: Partial<Draft>) => setD((cur) => ({ ...cur, ...patch }));
  const go = (step: number) => {
    setError(null);
    setEditing(null);
    update({ step });
  };
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/accueil"));
  const back = () => (d.step > 0 ? go(d.step - 1) : leave());
  const close = () =>
    confirmAction("Quitter la visite ?", "Votre saisie est gardée sur le téléphone : vous la reprendrez depuis la fiche de la parcelle.", "Quitter", leave);

  const obs = editing !== null ? d.observations[editing] : null;
  const setObs = (patch: Partial<ObsDraft>) =>
    setD((cur) => ({ ...cur, observations: cur.observations.map((o, i) => (i === editing ? { ...o, ...patch } : o)) }));
  const obsValid = (o: ObsDraft) => o.observation_type !== "plant_health" || o.symptoms.length > 0 || o.description.trim().length > 0;

  async function save() {
    if (!parcel || !workspace) return;
    setBusy(true);
    setError(null);
    const cycle = cycles.find((c) => c.id === d.cycle);
    const payload = {
      parcel: parcel.id,
      cultivation_unit: d.unit || null,
      crop_cycle: d.cycle || null,
      started_at: new Date().toISOString(),
      location: fix && fix.accuracy <= 50 ? fix.position : null,
      gps_accuracy_m: fix && fix.accuracy <= 50 ? Number(fix.accuracy.toFixed(2)) : null,
      general_condition: d.condition,
      notes: d.notes.trim(),
      observations: d.observations.map((o) => ({
        id: o.id,
        observation_type: o.observation_type,
        observed_stage: d.stage,
        severity: o.severity,
        symptoms: o.symptoms,
        affected_share: o.affected_share,
        description: o.description.trim(),
      })),
    };
    const label = `Visite · ${parcel.agroid ?? parcel.local_name ?? "parcelle"}${cycle ? ` · ${cycle.crop.name_fr}` : ""}`;
    try {
      const sent = await submitOp(api, { workspace, entity_type: "visit", params: {}, payload, label });
      const after = `@op:${sent.op.id}`;
      const visitRef = sent.kind === "applied" ? sent.id : after;
      // Photos : envoyées après la visite (elles attendent la visite si elle est en attente).
      let failed = 0;
      const files: [LocalFile, Record<string, string>, string][] = [
        ...d.observations.flatMap((o) => o.photos.map((p) => [p, { observation: o.id }, "photo_symptom"] as [LocalFile, Record<string, string>, string])),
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
        observations: d.observations.length,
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
        <View style={styles.badge}>{done.pending ? <CloudUpload size={32} color={colors.forest} /> : <Check size={34} color={colors.forest} />}</View>
        <T style={{ fontSize: 22, fontWeight: "700", textAlign: "center" }}>{done.pending ? "Visite gardée sur le téléphone" : "Visite enregistrée"}</T>
        <T style={{ color: colors.muted, textAlign: "center", lineHeight: 20 }}>
          {done.observations} observation{done.observations > 1 ? "s" : ""} · {done.photos} photo{done.photos > 1 ? "s" : ""}
          {done.pending ? "\nPas de réseau : tout partira au retour du réseau." : ""}
        </T>
        {done.warning ? <Alert tone="warning">{done.warning}</Alert> : null}
        <Button label="Retour à la fiche" onPress={leave} />
        <Button
          label="Nouvelle visite"
          variant="secondary"
          onPress={() => {
            setDone(null);
            setD(EMPTY);
          }}
        />
      </ScrollView>
    );
  }

  const header = parcel ? (
    <View style={styles.parcel}>
      <ClipboardList size={18} color={colors.forest} />
      <T style={{ flex: 1, fontWeight: "700" }} numberOfLines={1}>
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
      "Contexte",
      { label: "Continuer", onPress: () => go(1) },
      <>
        {cycles.length ? (
          <Card style={{ gap: 8 }}>
            <T style={styles.label}>Cycle suivi</T>
            <Chips
              label="Cycle suivi"
              options={cycles.map((c) => [c.id, `${c.crop.name_fr}${c.cultivation_unit ? ` · ${c.cultivation_unit.code}` : ""}`] as const)}
              value={d.cycle}
              onChange={(cycle) => update({ cycle, unit: cycles.find((c) => c.id === cycle)?.cultivation_unit?.id ?? d.unit })}
              clearable
            />
          </Card>
        ) : null}
        {units.length ? (
          <Card style={{ gap: 8 }}>
            <T style={styles.label}>Unité de culture (facultatif)</T>
            <Chips label="Unité de culture" options={units.map((u) => [u.id, u.name ? `${u.code} · ${u.name}` : u.code] as const)} value={d.unit} onChange={(unit) => update({ unit })} clearable />
          </Card>
        ) : null}
        <Card style={{ gap: 8 }}>
          <T style={styles.label}>Stade de la culture</T>
          <Chips label="Stade de la culture" options={pairs(refs.stages)} value={d.stage} onChange={(stage) => update({ stage })} clearable />
        </Card>
        <Card style={{ gap: 8 }}>
          <T style={styles.label}>État général de la parcelle</T>
          <Chips label="État général" options={pairs(refs.general_conditions)} value={d.condition} onChange={(condition) => update({ condition })} clearable />
        </Card>
        <T style={{ color: fix && fix.accuracy <= 50 ? colors.success : colors.muted, fontSize: 13 }}>
          {fix ? `Position de la visite : ± ${Math.round(fix.accuracy)} m` : "Recherche de la position GPS (facultative)…"}
        </T>
      </>,
      "Ce que vous voyez en arrivant : tout est facultatif.",
    );
  }

  if (d.step === 1) {
    return shell(
      1,
      "Observations",
      obs
        ? {
            label: "Valider l'observation",
            icon: <Check size={18} color="#fff" />,
            onPress: () => setEditing(null),
            disabled: !obsValid(obs),
            reason: "Choisissez au moins un symptôme, ou décrivez ce que vous voyez.",
          }
        : { label: d.observations.length ? "Continuer" : "Rien à signaler : continuer", onPress: () => go(2) },
      obs ? (
        <>
          <Card style={{ gap: 8 }}>
            <T style={styles.label}>Type d&apos;observation</T>
            <Chips label="Type d'observation" options={pairs(refs.observation_types)} value={obs.observation_type} onChange={(v) => v && setObs({ observation_type: v })} />
          </Card>
          <Card style={{ gap: 8 }}>
            <T style={styles.label}>Ce que vous voyez</T>
            <MultiChips label="Symptômes observés" options={pairs(refs.symptoms)} value={obs.symptoms} onChange={(symptoms) => setObs({ symptoms })} />
          </Card>
          <Card style={{ gap: 12 }}>
            <View style={{ gap: 8 }}>
              <T style={styles.label}>Gravité</T>
              <Chips label="Gravité" options={pairs(refs.severities)} value={obs.severity} onChange={(severity) => setObs({ severity })} clearable />
            </View>
            <View style={{ gap: 8 }}>
              <T style={styles.label}>Part de la parcelle touchée</T>
              <Chips label="Part touchée" options={pairs(refs.affected_share)} value={obs.affected_share} onChange={(affected_share) => setObs({ affected_share })} clearable />
            </View>
          </Card>
          <Card style={{ gap: 8 }}>
            <T style={styles.label}>Photos du problème</T>
            <T style={{ color: colors.muted, fontSize: 13 }}>De près (feuille, insecte), puis la plante entière. Elles serviront au diagnostic.</T>
            <PhotoStrip files={obs.photos} onChange={(photos) => setObs({ photos })} />
          </Card>
          <Card style={{ gap: 6 }}>
            <T style={styles.label}>Description (facultatif)</T>
            <Input accessibilityLabel="Description" value={obs.description} onChangeText={(description) => setObs({ description })} placeholder="ex. pucerons sous les feuilles, côté canal" multiline style={{ minHeight: 72 }} />
          </Card>
          <Button
            label="Supprimer cette observation"
            variant="ghost"
            icon={<Trash2 size={16} color={colors.danger} />}
            onPress={() => {
              setD((cur) => ({ ...cur, observations: cur.observations.filter((_, i) => i !== editing) }));
              setEditing(null);
            }}
          />
        </>
      ) : (
        <>
          {d.observations.map((o, i) => (
            <Pressable key={o.id} onPress={() => setEditing(i)} accessibilityRole="button" accessibilityLabel={`Modifier l'observation ${i + 1}`}>
              <Card style={{ gap: 6 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <T style={{ flex: 1, fontWeight: "700" }}>
                    {i + 1}. {labelOf(refs.observation_types, o.observation_type)}
                  </T>
                  <Pencil size={16} color={colors.forest} />
                </View>
                <T style={{ color: colors.muted }}>
                  {[o.symptoms.map((s) => labelOf(refs.symptoms, s)).join(", "), o.severity ? `gravité ${labelOf(refs.severities, o.severity).toLowerCase()}` : "", o.photos.length ? `${o.photos.length} photo${o.photos.length > 1 ? "s" : ""}` : ""]
                    .filter(Boolean)
                    .join(" · ") || o.description}
                </T>
              </Card>
            </Pressable>
          ))}
          <Pressable
            onPress={() => {
              setD((cur) => ({ ...cur, observations: [...cur.observations, newObservation()] }));
              setEditing(d.observations.length);
            }}
            accessibilityRole="button"
            style={({ pressed }) => [styles.add, pressed && { opacity: 0.8 }]}
          >
            <Plus size={20} color={colors.forest} />
            <T style={{ fontWeight: "700", color: colors.forest }}>Ajouter une observation</T>
          </Pressable>
        </>
      ),
      obs ? undefined : "Ravageurs, maladies, état de la culture, dégâts : une observation par problème.",
    );
  }

  if (d.step === 2) {
    return shell(
      2,
      "Photos et remarques",
      { label: d.photos.length || d.notes.trim() ? "Continuer" : "Passer", onPress: () => go(3) },
      <>
        <Card style={{ gap: 8 }}>
          <T style={styles.label}>Vue d&apos;ensemble de la parcelle</T>
          <T style={{ color: colors.muted, fontSize: 13 }}>Depuis un coin, toute la parcelle dans le cadre.</T>
          <PhotoStrip files={d.photos} onChange={(photos) => update({ photos })} />
        </Card>
        <Card style={{ gap: 6 }}>
          <T style={styles.label}>Remarques</T>
          <Input accessibilityLabel="Remarques" value={d.notes} onChangeText={(notes) => update({ notes })} placeholder="Échanges avec le producteur, conseils donnés…" multiline style={{ minHeight: 80 }} />
        </Card>
      </>,
    );
  }

  return shell(
    3,
    "Récapitulatif",
    { label: "Enregistrer la visite", icon: <Check size={18} color="#fff" />, onPress: () => void save(), loading: busy },
    <>
      <Card style={{ gap: 6 }}>
        <T style={styles.kicker}>Contexte</T>
        <T>
          {[
            cycles.find((c) => c.id === d.cycle)?.crop.name_fr,
            d.stage ? labelOf(refs.stages, d.stage) : "",
            d.condition ? `état ${labelOf(refs.general_conditions, d.condition).toLowerCase()}` : "",
          ]
            .filter(Boolean)
            .join(" · ") || "Non renseigné"}
        </T>
      </Card>
      <Card style={{ gap: 6 }}>
        <T style={styles.kicker}>Observations</T>
        {d.observations.length ? (
          d.observations.map((o, i) => (
            <T key={o.id}>
              {i + 1}. {labelOf(refs.observation_types, o.observation_type)}
              {o.symptoms.length ? ` — ${o.symptoms.map((s) => labelOf(refs.symptoms, s)).join(", ")}` : ""}
            </T>
          ))
        ) : (
          <T style={{ color: colors.muted }}>Rien à signaler</T>
        )}
      </Card>
      <Card style={{ gap: 6 }}>
        <T style={styles.kicker}>Photos</T>
        <T>{photoCount ? `${photoCount} photo${photoCount > 1 ? "s" : ""}, envoyée${photoCount > 1 ? "s" : ""} après la visite` : "Aucune"}</T>
      </Card>
    </>,
    "Vérifiez, puis enregistrez : sans réseau, la visite et ses photos partiront plus tard.",
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: "700" },
  kicker: { fontSize: 12, fontWeight: "700", color: colors.muted, textTransform: "uppercase", letterSpacing: 0.6 },
  parcel: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: radius.md, backgroundColor: colors.brand50 },
  add: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 56,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: colors.brand100,
    backgroundColor: colors.canvas,
  },
  badge: { alignSelf: "center", width: 72, height: 72, borderRadius: 36, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
});
