import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import {
  BookOpen,
  Camera,
  Check,
  CloudUpload,
  Images,
  Leaf,
  Search,
  Sprout,
} from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { MultiChips } from "@/components/chips";
import { StepShell } from "@/components/enrolment/step-shell";
import { FieldHelp } from "@/components/field-help";
import { Alert, Button, Input, T } from "@/components/ui";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { confirmAction } from "@/lib/confirm";
import { PLANT_PARTS, plantPartLabel } from "@/lib/diagnostics";
import { clearDraft, loadDraft, saveDraft } from "@/lib/enrolment-draft";
import {
  type FieldParcel,
  loadCropReferentials,
  loadFieldParcel,
  rings,
} from "@/lib/field-data";
import {
  type FieldGuide,
  type Suggestion,
  suggest,
  zoneOf,
} from "@/lib/field-guide";
import { saveHelp } from "@/lib/field-help-store";
import { formColumn } from "@/lib/layout";
import { uuid4 } from "@/lib/local-db";
import { type Eligibility, remainingLabel, ruleFor } from "@/lib/eligibility";
import { cachedGet } from "@/lib/offline-cache";
import { isLocalRef, submit as submitOp } from "@/lib/outbox";
import { type CachedParcel, loadSnapshot } from "@/lib/parcel-cache";
import {
  type LocalFile,
  attachmentBody,
  choosePhoto,
  previewUri,
  takePhoto,
} from "@/lib/photos";
import { useSession } from "@/lib/session";
import type { Paginated } from "@/lib/types";
import { colors, radius } from "@/theme";

const MAX_PHOTOS = 4;
type CycleRow = {
  id: string;
  status: string;
  crop: { code?: string; name_fr: string };
};
type Draft = {
  photos: LocalFile[];
  part: string;
  cycle: string;
  crop: string;
  note: string;
  symptoms: string[];
};
const EMPTY: Draft = {
  photos: [],
  part: "",
  cycle: "",
  crop: "",
  note: "",
  symptoms: [],
};

/** Centre approximatif d'une parcelle (moyenne des sommets), pour situer sa zone. */
function centerOf(geometry: unknown): [number, number] | null {
  const pts = rings(geometry).flat();
  if (!pts.length) return null;
  const sum = pts.reduce<[number, number]>(
    (acc, p) => [acc[0] + (p[0] ?? 0), acc[1] + (p[1] ?? 0)],
    [0, 0],
  );
  return [sum[0] / pts.length, sum[1] / pts.length];
}

/**
 * Demander un diagnostic (lot 2) : photos (appareil photo ou galerie), partie de la plante,
 * envoi. Trois écrans, gros boutons, tout se garde sur le téléphone sans réseau. Sous le capot :
 * une visite avec une observation, ses photos, puis la demande, dans la file d'envoi.
 */
export default function NewDiagnosticScreen() {
  const params = useLocalSearchParams<{ parcelle?: string }>();
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [parcelId, setParcelId] = useState(params.parcelle ?? "");
  const [parcel, setParcel] = useState<FieldParcel | null>(null);
  const [choices, setChoices] = useState<CachedParcel[]>([]);
  const [search, setSearch] = useState("");
  const [cycles, setCycles] = useState<CycleRow[]>([]);
  const [crops, setCrops] = useState<{ code: string; name_fr: string }[]>([]);
  const [d, setD] = useState<Draft>(EMPTY);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{
    pending: boolean;
    help: Suggestion[];
  } | null>(null);
  const [guide, setGuide] = useState<FieldGuide | null>(null);
  const [elig, setElig] = useState<Eligibility | null>(null);
  const personal = workspace === "personal";
  const withPicker = !params.parcelle;
  const steps = withPicker
    ? (["Parcelle", "Photos", "Plante", "Envoi"] as const)
    : (["Photos", "Plante", "Envoi"] as const);
  const offset = withPicker ? 1 : 0;
  const draftKey =
    workspace && parcelId ? `${workspace}:diagnostic:${parcelId}` : null;

  // Producteur (lot 9) : parcelles où il peut demander un diagnostic ce mois-ci.
  useEffect(() => {
    if (!workspace || !personal) return;
    void cachedGet<Eligibility>(api, "/api/v1/me/diagnostic-eligibility/", {
      workspace,
    })
      .then((r) => setElig(r.data))
      .catch(() => undefined);
  }, [workspace, personal]);
  const rule = personal ? ruleFor(elig, parcelId) : null;
  const blocked = personal && rule !== null && !rule.allowed;

  // Parcelles du téléphone, pour choisir quand on part de l'accueil.
  useEffect(() => {
    if (!workspace || !withPicker) return;
    void loadSnapshot(workspace).then((s) => setChoices(s?.parcels ?? []));
  }, [workspace, withPicker]);

  // Parcelle choisie : fiche, cycles en cours, cultures, brouillon.
  useEffect(() => {
    if (!workspace || !parcelId) return;
    let alive = true;
    void (async () => {
      try {
        const p = await loadFieldParcel(api, workspace, parcelId);
        if (!alive) return;
        setParcel(p);
        void cachedGet<FieldGuide>(api, "/api/v1/field-guide/", { workspace })
          .then((g) => alive && setGuide(g.data))
          .catch(() => undefined);
        const refs = await loadCropReferentials(api, workspace).catch(
          () => null,
        );
        if (alive && refs)
          setCrops(
            refs.crops.map((c) => ({ code: c.code, name_fr: c.name_fr })),
          );
        if (!isLocalRef(p.id)) {
          const list = await cachedGet<Paginated<CycleRow>>(
            api,
            "/api/v1/crop-cycles/",
            { workspace, query: { parcel: p.id } },
          ).catch(() => null);
          const current = (list?.data.results ?? []).filter(
            (c) => c.status === "in_progress" || c.status === "planned",
          );
          if (alive) setCycles(current);
          const only = current.length === 1 ? current[0] : undefined;
          if (alive && only)
            setD((cur) => ({ ...cur, cycle: cur.cycle || only.id }));
        }
        const saved = draftKey ? await loadDraft<Draft>(draftKey) : null;
        if (alive && saved) {
          const { meta: _meta, ...rest } = saved;
          setD((cur) => ({ ...cur, ...rest }));
        }
      } catch (e) {
        if (e instanceof SessionExpiredError) return expire();
        if (alive)
          setError(
            e instanceof NetworkError
              ? "Pas de réseau, et cette parcelle n'est pas encore sur le téléphone."
              : "Parcelle introuvable.",
          );
      }
    })();
    return () => {
      alive = false;
    };
  }, [workspace, parcelId, draftKey, expire]);

  useEffect(() => {
    if (!draftKey || done || !parcel) return;
    void saveDraft(draftKey, d, {
      step,
      saved_at: new Date().toISOString(),
      label: parcel.agroid ?? "Diagnostic",
    });
  }, [d, draftKey, done, parcel, step]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return choices
      .filter(
        (c) =>
          !q ||
          (c.agroid ?? "").toLowerCase().includes(q) ||
          c.local_name.toLowerCase().includes(q) ||
          (c.operator_name ?? "").toLowerCase().includes(q),
      )
      .slice(0, 40);
  }, [choices, search]);

  if (status !== "signedIn") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const update = (patch: Partial<Draft>) =>
    setD((cur) => ({ ...cur, ...patch }));
  const leave = () =>
    router.canGoBack() ? router.back() : router.replace("/accueil");
  const back = () => (step > 0 ? setStep(step - 1) : leave());
  const close = () =>
    confirmAction(
      "Quitter le diagnostic ?",
      "Vos photos sont gardées sur le téléphone : vous reprendrez depuis la parcelle.",
      "Quitter",
      leave,
    );
  const cycle = cycles.find((c) => c.id === d.cycle);
  const cropName =
    cycle?.crop.name_fr ?? crops.find((c) => c.code === d.crop)?.name_fr ?? "";
  const cropCode =
    cycle?.crop.code ??
    (d.crop || (cycles.length === 1 ? (cycles[0]?.crop.code ?? "") : ""));
  const symptomOptions = (guide?.symptoms ?? []).map(
    (x) => [x.code, x.label] as const,
  );
  const needCrop = !cycle && cycles.length !== 1;

  async function addPhoto(gallery: boolean) {
    setError(null);
    setPicking(true);
    try {
      const f = gallery ? await choosePhoto() : await takePhoto();
      if (f) update({ photos: [...d.photos, f].slice(0, MAX_PHOTOS) });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Photo impossible.");
    } finally {
      setPicking(false);
    }
  }

  async function send() {
    if (!parcel || !workspace) return;
    setBusy(true);
    setError(null);
    const obsId = uuid4();
    const part = plantPartLabel(d.part);
    const note = d.note.trim();
    const label = `Diagnostic · ${parcel.agroid ?? parcel.local_name ?? "parcelle"}${cropName ? ` · ${cropName}` : ""}`;
    try {
      const sent = await submitOp(api, {
        workspace,
        entity_type: "visit",
        params: {},
        label,
        payload: {
          parcel: parcel.id,
          crop_cycle: cycle ? cycle.id : null,
          started_at: new Date().toISOString(),
          notes: "",
          observations: [
            {
              id: obsId,
              observation_type: "plant_health",
              symptoms: d.symptoms,
              description:
                note || `Photo pour diagnostic (${part.toLowerCase()}).`,
              ...(cycle || !d.crop ? {} : { crop: d.crop }),
            },
          ],
        },
      });
      let pending = sent.kind !== "applied";
      let last = `@op:${sent.op.id}`;
      for (const file of d.photos) {
        const r = await submitOp(api, {
          workspace,
          entity_type: "attachment",
          params: {},
          label: `Photo · ${parcel.agroid ?? "diagnostic"}`,
          payload: {
            ...attachmentBody(file, "photo_symptom", { observation: obsId }),
            _after: last,
          },
        });
        if (r.kind !== "applied") pending = true;
        last = `@op:${r.op.id}`;
      }
      const asked = await submitOp(api, {
        workspace,
        entity_type: "diagnostic",
        params: {},
        label,
        payload: {
          observation: obsId,
          plant_part: d.part,
          question: note,
          _after: last,
        },
      });
      if (asked.kind !== "applied") pending = true;
      if (draftKey) await clearDraft(draftKey);
      // Aide de terrain : calculée sur le téléphone, gardée pour la fiche de la demande.
      const help = guide
        ? suggest(guide, {
            crop: cropCode,
            zone: zoneOf(guide, centerOf(parcel.geometry)),
            month: new Date().getMonth() + 1,
            part: d.part,
            symptoms: d.symptoms,
          })
        : [];
      await saveHelp(obsId, help).catch(() => undefined);
      setDone({ pending, help });
    } catch (e) {
      if (e instanceof SessionExpiredError) return expire();
      if (e instanceof NetworkError)
        setError("Pas de réseau : rien n'est perdu, réessayez.");
      else if (e instanceof ApiError && e.status === 403)
        setError("Votre rôle ne permet pas de demander un diagnostic.");
      else setError(e instanceof ApiError ? e.message : "Envoi impossible.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.canvas }}
        contentContainerStyle={[
          formColumn,
          { padding: 24, paddingTop: insets.top + 48, gap: 14 },
        ]}
      >
        <View style={styles.badge}>
          {done.pending ? (
            <CloudUpload size={32} color={colors.forest} />
          ) : (
            <Check size={34} color={colors.forest} />
          )}
        </View>
        <T style={{ fontSize: 22, fontWeight: "700", textAlign: "center" }}>
          {done.pending ? "Demande gardée sur le téléphone" : "Demande envoyée"}
        </T>
        <T style={{ color: colors.muted, textAlign: "center", lineHeight: 21 }}>
          {done.pending
            ? "Pas de réseau : elle partira toute seule au retour du réseau."
            : "Les photos sont analysées, puis un agronome PEST AI vous répond. Vous serez prévenu dans « Mes diagnostics »."}
        </T>
        <FieldHelp items={done.help} asked={d.symptoms.length > 0} />
        <Button
          label="Voir mes diagnostics"
          onPress={() => router.replace("/diagnostic")}
        />
        <Button label="Retour" variant="secondary" onPress={leave} />
      </ScrollView>
    );
  }

  const header = parcel ? (
    <View style={styles.parcel}>
      <Sprout size={18} color={colors.forest} />
      <T style={{ flex: 1, fontWeight: "700" }} numberOfLines={1}>
        {parcel.agroid ?? "Parcelle en attente d'envoi"} ·{" "}
        {parcel.local_name || "Parcelle"}
      </T>
    </View>
  ) : null;

  // Producteur arrivé depuis la fiche d'une parcelle où ce n'est pas possible (lot 9).
  if (!withPicker && blocked) {
    return (
      <StepShell
        steps={steps}
        kicker="Diagnostic"
        step={0}
        title="Demandez à votre agent"
        hint={rule?.message ?? ""}
        onBack={leave}
        onClose={close}
        next={{
          label: "Demander à mon agent",
          onPress: () => router.replace("/aide"),
        }}
      >
        {header}
        <Alert tone="info">
          Le diagnostic par photo est ouvert quand votre culture est en place,
          de la levée à la récolte, et dans la limite du mois. Votre agent peut
          venir voir, ou vous pouvez lui envoyer un message vocal.
        </Alert>
      </StepShell>
    );
  }

  // Étape « Parcelle » (depuis l'accueil seulement).
  if (withPicker && step === 0) {
    return (
      <StepShell
        steps={steps}
        kicker="Diagnostic"
        step={0}
        title="Quelle parcelle ?"
        hint="Celle où vous avez vu le problème."
        onBack={back}
        onClose={close}
        next={{
          label: "Continuer",
          onPress: () => setStep(1),
          disabled: !parcel || blocked,
          reason: !parcel
            ? "Choisissez une parcelle."
            : blocked
              ? (rule?.message ?? null)
              : null,
        }}
      >
        {blocked ? (
          <View style={{ gap: 8 }}>
            <Alert tone="info">{rule?.message}</Alert>
            <Button
              variant="secondary"
              label="Demander à mon agent"
              onPress={() => router.replace("/aide")}
            />
          </View>
        ) : null}
        <Input
          icon={<Search size={18} color={colors.muted} />}
          placeholder="AgroID, nom ou producteur"
          value={search}
          onChangeText={setSearch}
          accessibilityLabel="Chercher une parcelle"
        />
        {choices.length === 0 ? (
          <Alert tone="info">
            Aucune parcelle sur le téléphone : ouvrez l&apos;onglet Parcelles
            avec du réseau.
          </Alert>
        ) : null}
        <View style={{ gap: 8 }}>
          {filtered.map((c) => {
            const on = c.id === parcelId;
            return (
              <Pressable
                key={c.id}
                onPress={() => {
                  setParcel(null);
                  setParcelId(c.id);
                  setD(EMPTY);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                style={[styles.choice, on && styles.choiceOn]}
              >
                <T style={{ fontWeight: "700" }} mono>
                  {c.agroid ?? "En attente"}
                </T>
                <T style={{ color: colors.muted }} numberOfLines={1}>
                  {c.local_name || "Parcelle"}
                  {c.operator_name ? ` · ${c.operator_name}` : ""}
                </T>
                {personal && ruleFor(elig, c.id) ? (
                  <T
                    style={{
                      fontSize: 13,
                      color: ruleFor(elig, c.id)?.allowed
                        ? colors.success
                        : colors.muted,
                    }}
                  >
                    {ruleFor(elig, c.id)?.allowed
                      ? remainingLabel(ruleFor(elig, c.id)!)
                      : "Pas de diagnostic ici pour l'instant"}
                  </T>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </StepShell>
    );
  }

  const local = step - offset;
  if (local === 0) {
    return (
      <StepShell
        steps={steps}
        kicker="Diagnostic"
        step={step}
        title="Photographiez le problème"
        hint="De près, la partie malade bien nette, à la lumière du jour. Une photo de la plante entière aide aussi."
        onBack={back}
        onClose={close}
        next={{
          label: "Continuer",
          onPress: () => setStep(step + 1),
          disabled: d.photos.length === 0,
          reason: d.photos.length ? null : "Ajoutez au moins une photo.",
        }}
      >
        {header}
        {error ? <Alert>{error}</Alert> : null}
        {d.photos.length < MAX_PHOTOS ? (
          <View style={{ flexDirection: "row", gap: 10 }}>
            <BigButton
              Icon={Camera}
              label="Prendre une photo"
              onPress={() => void addPhoto(false)}
              busy={picking}
              primary
            />
            <BigButton
              Icon={Images}
              label="Choisir dans la galerie"
              onPress={() => void addPhoto(true)}
              busy={picking}
            />
          </View>
        ) : null}
        {d.photos.length ? (
          <View style={styles.thumbs}>
            {d.photos.map((f) => (
              <Pressable
                key={f.key}
                onPress={() =>
                  update({ photos: d.photos.filter((x) => x.key !== f.key) })
                }
                accessibilityRole="button"
                accessibilityLabel="Retirer cette photo"
              >
                <Image source={{ uri: previewUri(f) }} style={styles.thumb} />
                <T
                  style={{
                    fontSize: 12,
                    color: colors.muted,
                    textAlign: "center",
                    marginTop: 4,
                  }}
                >
                  Retirer
                </T>
              </Pressable>
            ))}
          </View>
        ) : null}
        <T style={{ color: colors.muted, fontSize: 13 }}>
          {d.photos.length}/{MAX_PHOTOS} photo{d.photos.length > 1 ? "s" : ""}
        </T>
      </StepShell>
    );
  }

  if (local === 1) {
    const ready = Boolean(d.part) && (!needCrop || Boolean(d.cycle || d.crop));
    return (
      <StepShell
        steps={steps}
        kicker="Diagnostic"
        step={step}
        title="Quelle partie de la plante ?"
        onBack={back}
        onClose={close}
        next={{
          label: "Continuer",
          onPress: () => setStep(step + 1),
          disabled: !ready,
          reason: ready
            ? null
            : d.part
              ? "Indiquez la culture."
              : "Touchez la partie photographiée.",
        }}
      >
        {header}
        <View style={styles.grid}>
          {PLANT_PARTS.map(([value, label]) => {
            const on = d.part === value;
            return (
              <Pressable
                key={value}
                onPress={() => update({ part: value })}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                style={[styles.part, on && styles.choiceOn]}
              >
                <Leaf size={22} color={on ? colors.forest : colors.muted} />
                <T
                  style={{
                    fontWeight: on ? "700" : "400",
                    textAlign: "center",
                  }}
                >
                  {label}
                </T>
              </Pressable>
            );
          })}
        </View>
        {symptomOptions.length ? (
          <View style={{ gap: 8 }}>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
            >
              <BookOpen size={16} color={colors.forest} />
              <T style={styles.label}>Ce que vous voyez (facultatif)</T>
            </View>
            <T style={{ color: colors.muted, fontSize: 13 }}>
              Cochez : l&apos;app vous montrera, même sans réseau, les problèmes
              connus qui y ressemblent.
            </T>
            <MultiChips
              label="Ce que vous voyez"
              options={symptomOptions}
              value={d.symptoms}
              onChange={(symptoms) => update({ symptoms })}
            />
          </View>
        ) : null}
        {cycles.length > 1 ? (
          <View style={{ gap: 8 }}>
            <T style={styles.label}>Sur quelle culture ?</T>
            <View style={styles.grid}>
              {cycles.map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => update({ cycle: c.id, crop: "" })}
                  style={[styles.part, d.cycle === c.id && styles.choiceOn]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: d.cycle === c.id }}
                >
                  <T style={{ fontWeight: "700" }}>{c.crop.name_fr}</T>
                </Pressable>
              ))}
            </View>
          </View>
        ) : cycles.length === 0 ? (
          <View style={{ gap: 8 }}>
            <T style={styles.label}>Quelle culture ?</T>
            <View style={styles.grid}>
              {crops.map((c) => (
                <Pressable
                  key={c.code}
                  onPress={() => update({ crop: c.code })}
                  style={[styles.part, d.crop === c.code && styles.choiceOn]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: d.crop === c.code }}
                >
                  <T style={{ fontWeight: d.crop === c.code ? "700" : "400" }}>
                    {c.name_fr}
                  </T>
                </Pressable>
              ))}
            </View>
          </View>
        ) : (
          <T style={{ color: colors.muted }}>
            Culture : {cycles[0]?.crop.name_fr}
          </T>
        )}
      </StepShell>
    );
  }

  return (
    <StepShell
      steps={steps}
      kicker="Diagnostic"
      step={step}
      title="Envoyer la demande"
      hint="Un agronome PEST AI regarde vos photos. Si l'IA est sûre d'elle, des premiers gestes sans produit arrivent tout de suite."
      onBack={back}
      onClose={close}
      next={{
        label: busy ? "Envoi…" : "Envoyer à PEST AI",
        onPress: () => void send(),
        loading: busy,
        disabled: busy,
      }}
    >
      {header}
      {error ? <Alert>{error}</Alert> : null}
      <View style={styles.thumbs}>
        {d.photos.map((f) => (
          <Image
            key={f.key}
            source={{ uri: previewUri(f) }}
            style={styles.thumb}
          />
        ))}
      </View>
      <T>
        {plantPartLabel(d.part)}
        {cropName ? ` · ${cropName}` : ""}
      </T>
      <T style={styles.label}>Ce que vous avez remarqué (facultatif)</T>
      <Input
        value={d.note}
        onChangeText={(note) => update({ note })}
        placeholder="Depuis quand, combien de plants…"
        multiline
        maxLength={2000}
        style={{ minHeight: 90, textAlignVertical: "top" }}
        accessibilityLabel="Ce que vous avez remarqué"
      />
    </StepShell>
  );
}

function BigButton({
  Icon,
  label,
  onPress,
  busy,
  primary,
}: {
  Icon: typeof Camera;
  label: string;
  onPress: () => void;
  busy?: boolean;
  primary?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.big,
        primary && styles.bigPrimary,
        pressed && { opacity: 0.85 },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={primary ? "#fff" : colors.forest} />
      ) : (
        <Icon size={30} color={primary ? "#fff" : colors.forest} />
      )}
      <T
        style={{
          fontWeight: "700",
          textAlign: "center",
          color: primary ? "#fff" : colors.forest,
        }}
      >
        {label}
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "center",
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.brand50,
  },
  parcel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.brand50,
  },
  big: {
    flex: 1,
    minHeight: 120,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.forest,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: 12,
    backgroundColor: colors.canvas,
  },
  bigPrimary: { backgroundColor: colors.forest },
  thumbs: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  thumb: {
    width: 96,
    height: 96,
    borderRadius: radius.md,
    backgroundColor: colors.subtle,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  part: {
    minWidth: 100,
    flexGrow: 1,
    flexBasis: "30%",
    minHeight: 72,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    padding: 10,
    backgroundColor: colors.canvas,
  },
  choice: {
    padding: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 2,
    backgroundColor: colors.canvas,
  },
  choiceOn: {
    borderColor: colors.forest,
    borderWidth: 2,
    backgroundColor: colors.brand50,
  },
  label: { fontWeight: "700" },
});
