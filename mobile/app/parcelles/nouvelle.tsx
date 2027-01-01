import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { Check, CloudUpload, Droplets, Fingerprint, FileText, Pencil, Printer, Route, Share2, Sprout, User } from "lucide-react-native";
import type * as React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, Image, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { type CaptureMode, CaptureStep } from "@/components/enrolment/capture-step";
import { RowCard } from "@/components/enrolment/kit";
import { PilotCropsStep } from "@/components/enrolment/pilot-crops-step";
import { SoilWaterStep, short } from "@/components/enrolment/soil-water-step";
import { EMPTY_LAND, type Land, LandStep, OWNERS, TENURES, landBody, ARRANGEMENTS, RENTS } from "@/components/enrolment/land-step";
import { type NewProducer, ProducerStep } from "@/components/enrolment/producer-step";
import { ProducerAccount } from "@/components/producer-account";
import { ENROLMENT_STEPS, StepShell } from "@/components/enrolment/step-shell";
import { PhotoStrip } from "@/components/photos";
import { BrandQr } from "@/components/brand-qr";
import { FieldArt, type FieldArtKind } from "@/components/home-art";
import { Alert, Button, Card, T } from "@/components/ui";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { confirmAction } from "@/lib/confirm";
import { type CropPlan, intentsBody } from "@/lib/crop-intents";
import { clearDraft, loadDraft, saveDraft } from "@/lib/enrolment-draft";
import { type PickedProducer, findLocalProducer, loadCropReferentials } from "@/lib/field-data";
import { formatArea } from "@/lib/geo";
import { type Fix, medianAccuracy, ringAreaM2, toPolygon, useLiveFix } from "@/lib/gps-track";
import { submit as submitOp } from "@/lib/outbox";
import { type LocalFile, attachmentBody } from "@/lib/photos";
import { toInternationalPhone } from "@/lib/phone";
import { agroidUrl } from "@/lib/qr";
import { cropsSummary } from "@/lib/pilot-crops";
import { useSession } from "@/lib/session";
import { type SiteValues, hasSiteData, labelOf, siteBody, useSiteReferentials } from "@/lib/site";
import { EMPTY_SOIL, type SoilDraft, checkSoil, lastKitModel, rememberKitModel, soilBody } from "@/lib/soil";
import { formColumn } from "@/lib/layout";
import { colors, radius } from "@/theme";
import { StatusLight } from "@/lib/status-bar";

type Candidate = { id: string; display_name: string; locality: string; phone_hint: string; in_organization: boolean; can_attach: boolean };

/** Tout ce que l'agent a saisi : gardé sur le téléphone à chaque changement (brouillon). */
type Draft = {
  /** 2 : parcours du lot 19F (0 producteur, 1 contour, 2 foncier, 3 sol et eau + mesure, 4 cultures, 5 récap). */
  v?: number;
  step: number;
  producer: PickedProducer | null;
  newProducer: NewProducer | null;
  /** Producteur déjà envoyé ou mis en file pendant cet enrôlement (évite un doublon au 2e essai). */
  producerRef: string | null;
  name: string;
  mode: CaptureMode;
  points: Fix[];
  position: Fix | null;
  land: Land;
  site: SiteValues;
  soil: SoilDraft;
  /** Cultures prévues (lot 16), plusieurs possibles. */
  crops?: CropPlan[];
  /** Photo de la parcelle et document foncier (facultatifs), envoyés après la parcelle. */
  photos?: LocalFile[];
  documents?: LocalFile[];
};

const EMPTY: Draft = {
  v: 2,
  step: 0,
  producer: null,
  newProducer: null,
  producerRef: null,
  name: "",
  mode: "walk",
  points: [],
  position: null,
  land: EMPTY_LAND,
  site: { evidence: "declared" },
  soil: EMPTY_SOIL,
  crops: [],
};

type Done = { id: string; agroid: string | null; status: string; pending: boolean; area: number | null; who: string; producer: string | null; firstName: string };

/** Étape d'un brouillon : ceux d'avant le lot 19F avaient une étape « Mesures du sol » à part. */
function draftStep(saved: Partial<Draft>): number {
  const step = saved.step ?? 0;
  if (saved.v === 2) return Math.min(step, 5);
  return step >= 4 ? step - 1 : step;
}

/** Lot 20E : parcours court du producteur (le sol et l'eau sont mesurés par l'agent). */
const PRODUCER_STEPS = ["Contour", "Propriétaire", "Cultures", "Envoi"] as const;

const label = (pairs: readonly (readonly [string, string])[], v: string) => pairs.find(([k]) => k === v)?.[1] ?? v;

/**
 * Enrôlement d'une parcelle, étape par étape : producteur, contour, foncier, sol et eau,
 * récapitulatif, puis AgroID. Avec ou sans réseau (file d'envoi) ; brouillon gardé à chaque
 * changement et repris à la réouverture.
 */
export default function EnrolmentScreen() {
  const { status, workspace, expire } = useSession();
  const params = useLocalSearchParams<{ producteur?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [d, setD] = useState<Draft>(EMPTY);
  const [ready, setReady] = useState(false);
  const [resumed, setResumed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [proposed, setProposed] = useState<string | null>(null);
  const personal = workspace === "personal";
  const { fix, error: gpsError, supported } = useLiveFix(ready && !done && d.step === 1 && status === "signedIn");
  const refs = useSiteReferentials(workspace);
  const [cropList, setCropList] = useState<{ code: string; name_fr: string }[] | null>(null);
  const soilParams = refs?.soil_parameters ?? null;
  const update = useCallback((patch: Partial<Draft>) => setD((cur) => ({ ...cur, ...patch })), []);
  const setPoints = useCallback((fn: (pts: Fix[]) => Fix[]) => setD((cur) => ({ ...cur, points: fn(cur.points) })), []);

  // Brouillon repris (ou exploitant prérempli depuis sa fiche).
  useEffect(() => {
    if (!workspace) return;
    let cancelled = false;
    void (async () => {
      const saved = await loadDraft<Draft>(workspace);
      if (cancelled) return;
      // Un relevé déjà commencé n'est jamais écrasé : il est repris en priorité.
      const started = saved && (saved.points.length > 0 || saved.position);
      if (params.producteur && !started) {
        const id = params.producteur;
        const local = await findLocalProducer(workspace, id);
        const producer =
          local ?? (await api.request<PickedProducer>(`/api/v1/producers/${id}/`, { workspace }).catch(() => null));
        if (!cancelled) setD({ ...EMPTY, producer, step: producer ? 1 : 0 });
      } else if (saved) {
        const { meta: _meta, ...rest } = saved;
        setD({ ...EMPTY, ...rest, v: 2, step: draftStep(rest), soil: rest.soil ?? EMPTY_SOIL });
        setResumed(true);
      } else if (personal) {
        setD({ ...EMPTY, step: 1 });
      }
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [workspace, params.producteur, personal]);

  // Cultures du référentiel (gardées sur le téléphone pour l'enrôlement hors ligne).
  useEffect(() => {
    if (!workspace) return;
    loadCropReferentials(api, workspace)
      .then((r) => setCropList(r.crops))
      .catch(() => setCropList((cur) => cur ?? null));
  }, [workspace]);

  // Modèle du kit prérempli avec le dernier utilisé sur ce téléphone.
  useEffect(() => {
    if (!ready || d.step !== 3 || d.soil.device) return;
    void lastKitModel().then((m) => m && setD((cur) => (cur.soil.device ? cur : { ...cur, soil: { ...cur.soil, device: m } })));
  }, [ready, d.step, d.soil.device]);

  // Numéro d'adhérent proposé pour un nouveau producteur.
  useEffect(() => {
    if (!workspace || personal) return;
    api
      .request<{ proposed: string }>("/api/v1/producers/membership-number/", { workspace })
      .then((r) => setProposed(r.proposed))
      .catch(() => setProposed(null));
  }, [workspace, personal]);

  // Brouillon enregistré à chaque changement, sans délai : quitter l'écran juste après un point
  // ne doit pas le perdre (écritures IndexedDB faites dans l'ordre).
  const who = d.producer
    ? `${d.producer.first_name} ${d.producer.last_name}`.trim()
    : d.newProducer
      ? `${d.newProducer.first} ${d.newProducer.last}`.trim()
      : "";
  useEffect(() => {
    if (!ready || !workspace || done) return;
    void saveDraft(workspace, d, {
      step: d.step,
      saved_at: new Date().toISOString(),
      label: [d.name.trim() || "Parcelle", who].filter(Boolean).join(" · "),
    });
  }, [d, ready, workspace, done, who]);

  const goBack = useCallback(() => {
    setError(null);
    if (d.step > (personal ? 1 : 0)) {
      // Lot 20E : le producteur ne passe pas par « Sol et eau » (c'est l'agent qui mesure).
      update({ step: personal && d.step === 4 ? 2 : d.step - 1 });
      return true;
    }
    if (router.canGoBack()) router.back();
    else router.replace("/accueil");
    return true;
  }, [d.step, personal, router, update]);

  // Bouton retour d'Android : étape précédente.
  const backRef = useRef(goBack);
  backRef.current = goBack;
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => (done ? false : backRef.current()));
    return () => sub.remove();
  }, [done]);

  const ring = useMemo(() => d.points.map((p) => p.position), [d.points]);

  if (status !== "signedIn") return <Redirect href="/connexion" />;
  // Lot 20G (09/12/2026) : seuls PEST AI et l'agent enregistrent les champs (le serveur refuse
  // aussi). Le parcours court du producteur reste prêt pour le producteur indépendant (phase 2).
  if (personal) return <Redirect href="/champs" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const close = () => {
    const leave = () => (router.canGoBack() ? router.back() : router.replace("/accueil"));
    const touched = d.producer || d.newProducer || d.points.length || d.position || d.name;
    if (!touched) return leave();
    confirmAction(
      "Quitter l'enrôlement ?",
      "Votre saisie est gardée sur le téléphone : vous la reprendrez depuis l'accueil.",
      "Quitter",
      leave,
    );
  };

  const restart = () =>
    confirmAction("Recommencer ?", "Le brouillon en cours sera effacé.", "Recommencer", () => {
      void clearDraft(workspace);
      setD({ ...EMPTY, step: personal ? 1 : 0 });
      setResumed(false);
      setCandidates(null);
      setError(null);
    });

  // ── Validation des étapes ──────────────────────────────────────────────
  const np = d.newProducer;
  const producerOk = personal || Boolean(d.producer) || Boolean(np && np.first.trim() && np.last.trim());
  const located = d.mode === "position" ? Boolean(d.position) : d.points.length >= 3;
  const ownerOk = d.land.owner !== "other" || d.land.ownerName.trim().length > 1;
  const area = d.mode === "position" ? null : ringAreaM2(ring);
  const soilCheck = soilParams ? checkSoil(soilParams.filter((p) => p.kit), d.soil) : { errors: {}, unusual: {}, filled: 0 };
  const soilOk = Object.keys(soilCheck.errors).length === 0;

  // ── Envoi ─────────────────────────────────────────────────────────────
  async function ensureProducer(confirmNew = false): Promise<string | null> {
    if (personal) return null;
    if (d.producer) return d.producer.id;
    if (d.producerRef) return d.producerRef;
    if (!np) return null;
    const sent = await submitOp(api, {
      workspace: workspace as string,
      entity_type: "producer",
      params: {},
      label: [`${np.first.trim()} ${np.last.trim()}`, np.locality.trim()].filter(Boolean).join(" · "),
      payload: {
        first_name: np.first.trim(),
        last_name: np.last.trim(),
        sex: np.sex,
        locality_text: np.locality.trim(),
        phone_number: np.phone.trim() ? toInternationalPhone(np.phone, np.country) : "",
        relationship_type: "member",
        membership_number: np.membership.trim(),
        confirm_new: confirmNew,
      },
    });
    const ref = sent.kind === "applied" ? sent.id : `@op:${sent.op.id}`;
    update({ producerRef: ref });
    return ref;
  }

  async function finish(confirmNew = false) {
    setError(null);
    setBusy(true);
    try {
      let operator: string | null;
      try {
        operator = await ensureProducer(confirmNew);
      } catch (e) {
        if (e instanceof ApiError && e.status === 409) {
          setCandidates(((e.body as { candidates?: Candidate[] }) ?? {}).candidates ?? []);
          return;
        }
        throw e;
      }
      const body: Record<string, unknown> = { local_name: d.name.trim(), operator, ...landBody(d.land, true) };
      if (hasSiteData(d.site)) body.site = siteBody(d.site);
      const soil = soilParams ? soilBody(soilParams, d.soil, d.mode === "position" ? (d.position?.position as [number, number]) : null) : null;
      if (soil) {
        body.soil_test = soil;
        void rememberKitModel(d.soil.device);
      }
      if (d.crops?.length) body.crop_intents = intentsBody(d.crops);
      if (d.mode === "position") {
        body.position = d.position?.position ?? null;
        body.capture_method = "gps_points";
      } else {
        body.geometry = toPolygon(d.points);
        body.capture_method = d.mode === "walk" ? "gps_walk" : "gps_points";
        body.gps_accuracy_m = medianAccuracy(d.points);
        body.captured_at = new Date((d.points[d.points.length - 1] as Fix).at).toISOString();
      }
      const sent = await submitOp(api, {
        workspace: workspace as string,
        entity_type: "parcel",
        params: {},
        payload: body,
        label: [d.name.trim() || "Parcelle sans nom", who].filter(Boolean).join(" · "),
      });
      // Photo et document : envoyés après la parcelle (ils l'attendent si elle est en file).
      const parcelRef = sent.kind === "applied" ? sent.id : `@op:${sent.op.id}`;
      const files: [LocalFile, string][] = [
        ...(d.photos ?? []).map((f) => [f, "photo_overview"] as [LocalFile, string]),
        ...(d.documents ?? []).map((f) => [f, "tenure_document"] as [LocalFile, string]),
      ];
      for (const [file, purpose] of files) {
        await submitOp(api, {
          workspace: workspace as string,
          entity_type: "attachment",
          params: {},
          payload: { ...attachmentBody(file, purpose, { parcel: parcelRef }), _after: `@op:${sent.op.id}` },
          label: `${purpose === "photo_overview" ? "Photo" : "Document foncier"} · ${d.name.trim() || "parcelle"}`,
        }).catch((e) => {
          if (e instanceof SessionExpiredError) throw e;
        });
      }
      await clearDraft(workspace as string);
      setDone(
        sent.kind === "applied"
          ? {
              id: sent.id,
              agroid: String(sent.result.agroid ?? ""),
              status: String(sent.result.status ?? ""),
              pending: false,
              area,
              who,
              producer: operator && !operator.startsWith("@op:") ? operator : null,
              firstName: d.producer?.first_name ?? np?.first.trim() ?? "",
            }
          : { id: `@op:${sent.op.id}`, agroid: null, status: "", pending: true, area, who, producer: null, firstName: "" },
      );
    } catch (e) {
      if (e instanceof SessionExpiredError) return expire();
      if (e instanceof NetworkError) setError("Pas de réseau : votre saisie est gardée. Réessayez dès que le réseau revient.");
      else if (e instanceof ApiError && e.status === 403) setError("Votre rôle ne permet pas d'enregistrer une parcelle.");
      else setError(e instanceof ApiError ? e.message : "Une erreur est survenue.");
    } finally {
      setBusy(false);
    }
  }

  // ── Écran final : l'AgroID ────────────────────────────────────────────
  if (done) {
    const again = () => {
      setDone(null);
      setCandidates(null);
      setResumed(false);
      setD({ ...EMPTY, step: personal ? 1 : 0 });
    };
    const sameProducer = () => {
      const keep = d.producer ?? (d.producerRef && np ? ({ id: d.producerRef, first_name: np.first, last_name: np.last, locality_text: np.locality, pending: d.producerRef.startsWith("@op:") } as PickedProducer) : null);
      setDone(null);
      setD({ ...EMPTY, producer: keep, step: keep || personal ? 1 : 0 });
    };
    const flagged = done.status === "pending_validation";
    return (
      <ScrollView style={{ flex: 1, backgroundColor: colors.forest }} contentContainerStyle={[formColumn, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 24, paddingHorizontal: 20, gap: 16 }]}>
        <StatusLight />
        <View style={{ alignItems: "center", gap: 10 }}>
          <View style={styles.doneBadge}>
            {done.pending ? <CloudUpload size={34} color={colors.forest} /> : <Check size={36} color={colors.forest} strokeWidth={3} />}
          </View>
          <T style={{ color: "#fff", fontSize: 26, fontWeight: "600", textAlign: "center" }} accessibilityRole="header">
            {done.pending ? "Parcelle gardée sur le téléphone" : "Parcelle enrôlée"}
          </T>
          <T style={{ color: "rgba(255,255,255,0.8)", textAlign: "center", lineHeight: 20 }}>
            {done.pending
              ? "Pas de réseau : elle partira toute seule au retour du réseau et recevra alors son AgroID."
              : "Son identité numérique est créée."}
          </T>
        </View>

        {/* Carte AgroID de la parcelle : seule la parcelle a un QR code. */}
        <View style={styles.idCard} accessible accessibilityLabel={`Carte AgroID${done.agroid ? ` ${done.agroid}` : ""}, ${d.name.trim() || "parcelle sans nom"}`}>
          <View style={styles.idBand}>
            <View style={styles.idLogo}>
              <Image source={require("../../assets/brand/pest-ai-mark.png")} style={{ width: 20, height: 22 }} resizeMode="contain" accessible={false} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T style={{ color: "#fff", fontSize: 16, fontWeight: "600" }}>AgroID</T>
              <T style={{ color: colors.onForestMuted, fontSize: 13 }} numberOfLines={1}>
                Identité numérique de la parcelle
              </T>
            </View>
            <Fingerprint size={22} color={colors.gold} />
          </View>
          <View style={styles.idBody}>
            {done.agroid ? (
              <>
                <View style={styles.qrFrame}>
                  <BrandQr value={agroidUrl(done.agroid)} size={228} label={`QR code de l'AgroID ${done.agroid}`} />
                </View>
                <View style={styles.codePill}>
                  <T mono style={styles.agroid} accessibilityLabel={`AgroID ${done.agroid}`} selectable>
                    {done.agroid}
                  </T>
                </View>
              </>
            ) : (
              <View style={styles.qrWait}>
                <CloudUpload size={40} color={colors.lineStrong} />
                <T style={{ color: colors.muted, textAlign: "center" }}>L&apos;AgroID et son QR code s&apos;afficheront après l&apos;envoi, au retour du réseau.</T>
              </View>
            )}
            <View style={styles.idFacts}>
              <T style={{ fontWeight: "600", fontSize: 18, textAlign: "center" }}>{d.name.trim() || "Parcelle sans nom"}</T>
              <T style={{ color: colors.muted, textAlign: "center", fontSize: 15 }}>
                {[done.who, done.area ? formatArea(done.area) : "Position seule"].filter(Boolean).join(" · ")}
              </T>
            </View>
          </View>
        </View>
        {done.agroid ? (
          <View style={{ flexDirection: "row", justifyContent: "center", gap: 28 }}>
            {[
              { Icon: Share2, label: "Partager", onPress: () => void shareAgroid(done.agroid as string, d.name.trim()), off: false },
              { Icon: Printer, label: "Imprimer", onPress: () => Platform.OS === "web" && typeof window !== "undefined" && window.print(), off: Platform.OS !== "web" },
            ].map((a) => (
              <Pressable key={a.label} onPress={a.onPress} disabled={a.off} accessibilityRole="button" style={[{ alignItems: "center", gap: 6 }, a.off && { opacity: 0.35 }]}>
                <View style={styles.shareBtn}>
                  <a.Icon size={24} color="#fff" strokeWidth={2} />
                </View>
                <T style={{ color: "#fff", fontSize: 14, fontWeight: "500" }}>{a.label}</T>
              </Pressable>
            ))}
          </View>
        ) : null}
        {/* Lot 19F : recommandations du sol juste après l'enrôlement. */}
        {!done.pending && (d.crops?.length || soilCheck.filled) ? (
          <Pressable
            onPress={() => router.push({ pathname: "/parcelles/sol-resultat", params: { id: done.id } })}
            accessibilityRole="button"
            style={({ pressed }) => [styles.gold, pressed && { opacity: 0.85 }]}
          >
            <Sprout size={24} color={colors.night} strokeWidth={2} />
            <T style={{ color: colors.night, fontSize: 18, fontWeight: "700" }}>Recommandations du sol</T>
          </Pressable>
        ) : done.pending && (d.crops?.length || soilCheck.filled) ? (
          <Alert tone="info">Le bilan de sol s&apos;affichera sur la fiche de la parcelle après l&apos;envoi.</Alert>
        ) : null}
        {flagged ? <Alert tone="warning">Contour à vérifier (précision, surface ou chevauchement) : un agronome le contrôlera.</Alert> : null}

        {/* Lot 8 : le producteur a un smartphone ? Son compte s'ouvre ici, avec lui. */}
        {!personal && done.producer && workspace ? (
          <ProducerAccount
            producerId={done.producer}
            firstName={done.firstName}
            hasAccount={false}
            workspace={workspace}
            onExpired={expire}
            title="Le producteur a un smartphone ?"
          />
        ) : !personal && done.pending && done.who ? (
          <Alert tone="info">Son compte PEST AI s&apos;ouvrira depuis sa fiche producteur, une fois l&apos;enrôlement envoyé.</Alert>
        ) : null}

        <View style={{ gap: 10 }}>
          {!done.pending ? (
            <Button label="Voir la fiche de la parcelle" variant="secondary" onPress={() => router.replace({ pathname: "/parcelles/[id]", params: { id: done.id } })} />
          ) : null}
          <Button label="Ajouter une unité de culture" variant="secondary" onPress={() => router.push({ pathname: "/parcelles/unite", params: { id: done.id } })} />
          <Button label="Démarrer un cycle" variant="secondary" onPress={() => router.push({ pathname: "/cycles/nouveau", params: { parcelle: done.id } })} />
          {!personal && done.who ? <Button label={`Autre parcelle de ${done.who}`} variant="secondary" onPress={sameProducer} /> : null}
          <Button label="Enrôler une autre parcelle" variant="secondary" onPress={again} />
          <Pressable onPress={() => router.replace("/accueil")} accessibilityRole="button" style={{ padding: 12, alignItems: "center" }}>
            <T style={{ color: "#fff", fontWeight: "700" }}>Retour à l&apos;accueil</T>
          </Pressable>
        </View>
      </ScrollView>
    );
  }

  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.surface }} />;

  const banner = resumed ? (
    <View style={styles.resumed}>
      <T style={{ flex: 1, color: colors.forest, fontSize: 13 }}>Enrôlement repris là où vous l&apos;aviez laissé.</T>
      <Pressable onPress={restart} accessibilityRole="button" hitSlop={8}>
        <T style={{ color: colors.forest, fontWeight: "700", fontSize: 13 }}>Recommencer</T>
      </Pressable>
    </View>
  ) : null;
  const go = (step: number) => {
    setError(null);
    update({ step });
  };

  // ── Étapes ────────────────────────────────────────────────────────────
  const kicker = personal ? "Tracer mon champ" : `Nouvelle parcelle${who ? ` · ${who}` : ""}`;
  // Lot 20E : parcours court du producteur (contour, à qui est le champ, cultures, envoi).
  const steps = personal ? PRODUCER_STEPS : ENROLMENT_STEPS;
  const idx = (agentIndex: number) => (personal ? ([0, 1, 1, 2, 3][agentIndex] ?? agentIndex) : agentIndex);
  const skip = (step: number) => ({ label: "Passer", onPress: () => go(step) });

  if (d.step === 0) {
    return (
      <StepShell
        step={-1}
        kicker="Nouvelle parcelle"
        title="Pour quel producteur ?"
        icon={User}
        hint="Cherchez-le, ou enrôlez-le s'il n'est pas encore enregistré."
        onBack={goBack}
        onClose={close}
        saved={Boolean(d.producer || np)}
        next={{
          label: "Suivant",
          onPress: () => go(1),
          disabled: !producerOk,
          reason: np ? "Indiquez le prénom et le nom." : "Choisissez l'exploitant ou enrôlez un nouveau producteur.",
        }}
      >
        {banner}
        <ProducerStep
          workspace={workspace}
          picked={d.producer}
          onPick={(p) => update({ producer: p, newProducer: null, producerRef: null })}
          draft={np}
          onDraft={(p) => update({ newProducer: p, producerRef: null })}
          proposedNumber={proposed}
        />
      </StepShell>
    );
  }

  if (d.step === 1) {
    return (
      <StepShell
        step={idx(0)}
        steps={steps}
        kicker={kicker}
        title={personal ? "Faites le tour du champ" : "Contour"}
        icon={Route}
        onBack={goBack}
        onClose={close}
        saved={d.points.length > 0 || Boolean(d.position)}
        next={{
          label: d.mode === "position" ? "Suivant" : "Fermer le contour",
          onPress: () => go(2),
          disabled: !located,
          reason: d.mode === "position" ? "Enregistrez la position de la parcelle." : "Il faut au moins 3 points pour former un contour.",
        }}
      >
        {banner}
        <CaptureStep
          name={d.name}
          onName={(name) => update({ name })}
          mode={d.mode}
          onMode={(mode) => update({ mode })}
          points={d.points}
          onPoints={setPoints}
          position={d.position}
          onPosition={(position) => update({ position })}
          fix={fix}
          gpsError={gpsError}
          supported={supported}
        />
        {personal ? null : (
          <Card style={{ gap: 8 }}>
            <T style={{ fontSize: 14, fontWeight: "700" }}>Photo de la parcelle (facultatif)</T>
            <T style={{ color: colors.muted, fontSize: 13 }}>Depuis un coin, toute la parcelle dans le cadre.</T>
            <PhotoStrip files={d.photos ?? []} onChange={(photos) => update({ photos })} max={2} />
          </Card>
        )}
      </StepShell>
    );
  }

  if (d.step === 2) {
    return (
      <StepShell
        step={idx(1)}
        steps={steps}
        kicker={kicker}
        title={personal ? "À qui est ce champ ?" : "Foncier"}
        icon={FileText}
        onBack={goBack}
        onClose={close}
        saved
        next={{ label: "Suivant", onPress: () => go(personal ? 4 : 3), disabled: !ownerOk, reason: "Indiquez le nom du propriétaire.", secondary: ownerOk ? skip(personal ? 4 : 3) : null }}
      >
        <LandStep value={d.land} onChange={(land) => update({ land })} personal={personal} />
        {personal ? null : (
          <Card style={{ gap: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <FieldArt kind="report" size={30} />
              <T style={{ fontSize: 16, fontWeight: "600", flex: 1 }}>Photo d&apos;un document (facultatif)</T>
            </View>
            <T style={{ color: colors.muted, fontSize: 13 }}>Acte, délibération, attestation : en photo ou en PDF.</T>
            <PhotoStrip files={d.documents ?? []} onChange={(documents) => update({ documents })} label="Ajouter un document" document max={2} />
          </Card>
        )}
      </StepShell>
    );
  }

  if (d.step === 3) {
    return (
      <StepShell
        step={idx(2)}
        steps={steps}
        kicker={kicker}
        title="Sol et eau"
        icon={Droplets}
        onBack={goBack}
        onClose={close}
        saved
        next={{
          label: "Suivant",
          onPress: () => go(4),
          disabled: !soilOk,
          reason: "Corrigez les valeurs impossibles (en rouge).",
          secondary: soilOk ? skip(4) : null,
        }}
      >
        <SoilWaterStep refs={refs} site={d.site} onSite={(site) => update({ site })} soilParams={soilParams} soil={d.soil} onSoil={(soil) => update({ soil })} />
      </StepShell>
    );
  }

  if (d.step === 4) {
    return (
      <StepShell
        step={idx(3)}
        steps={steps}
        kicker={kicker}
        title={personal ? "Qu'allez-vous cultiver ?" : "Cultures prévues"}
        icon={Sprout}
        onBack={goBack}
        onClose={close}
        saved
        next={{ label: "Suivant", onPress: () => go(5), secondary: skip(5) }}
      >
        <PilotCropsStep crops={cropList} value={d.crops ?? []} onChange={(crops) => update({ crops })} />
      </StepShell>
    );
  }

  // ── Récapitulatif ──────────────────────────────────────────────────────
  const cropNames = Object.fromEntries((cropList ?? []).map((c) => [c.code, c.name_fr]));
  const owner =
    d.land.owner === "unknown"
      ? "Propriétaire non renseigné"
      : [
          d.land.owner === "other"
            ? label(ARRANGEMENTS, d.land.arrangement) || `Propriétaire : ${d.land.ownerName.trim()}`
            : label(OWNERS.map((o) => [o.value, personal && o.personalLabel ? o.personalLabel : o.label] as const), d.land.owner),
          label(TENURES, d.land.tenure),
          d.land.owner === "other" && d.land.rent ? label(RENTS, d.land.rent) : "",
        ]
          .filter(Boolean)
          .join(" · ");
  const siteLine = ["water_source", "irrigation_method", "soil_local_type"]
    .map((k) => (d.site[k] ? short(labelOf(refs, k, d.site[k])) : ""))
    .filter(Boolean)
    .join(" · ");
  const contour =
    d.mode === "position"
      ? `Position seule (± ${Math.round(d.position?.accuracy ?? 0)} m)`
      : `${formatArea(area ?? 0)} · ${d.mode === "walk" ? "marché au GPS" : "coin par coin"}`;
  return (
    <StepShell
      step={idx(4)}
      steps={steps}
      kicker={kicker}
      title={personal ? "Vérifiez et envoyez" : "Récapitulatif"}
      icon={Check}
      onBack={goBack}
      onClose={close}
      next={{
        label: personal ? "Enregistrer mon champ" : "Enregistrer la parcelle",
        icon: <Check size={22} color="#fff" strokeWidth={2.4} />,
        onPress: () => void finish(false),
        loading: busy,
        disabled: !producerOk || !located || !ownerOk || !soilOk || Boolean(candidates),
        reason: candidates ? "Choisissez d'abord ci-dessus." : "Une étape est incomplète.",
      }}
    >
      {error ? <Alert>{error}</Alert> : null}
      {candidates ? (
        <Card style={{ gap: 10, backgroundColor: colors.warningBg }}>
          <T style={{ fontSize: 16, fontWeight: "700", color: colors.warning }}>Ce producteur existe peut-être déjà</T>
          <T style={{ color: colors.ink, lineHeight: 20 }}>Même téléphone, ou même nom dans la même localité. Vérifiez avec lui.</T>
          {candidates.map((c) => (
            <View key={c.id} style={styles.candidate}>
              <View style={{ flex: 1 }}>
                <T style={{ fontWeight: "700" }}>{c.display_name}</T>
                <T style={{ color: colors.muted, fontSize: 13 }}>
                  {[c.locality, c.phone_hint ? `tél. ${c.phone_hint}` : ""].filter(Boolean).join(" · ") || "Localité non renseignée"}
                </T>
              </View>
              {c.in_organization ? (
                <Button
                  label="C'est lui"
                  variant="secondary"
                  onPress={() => {
                    const [first, ...rest] = c.display_name.split(" ");
                    update({ producer: { id: c.id, first_name: first ?? "", last_name: rest.join(" "), locality_text: c.locality }, newProducer: null, producerRef: null });
                    setCandidates(null);
                  }}
                />
              ) : c.can_attach ? (
                <Button
                  label="Rattacher"
                  variant="secondary"
                  loading={busy}
                  onPress={async () => {
                    setBusy(true);
                    setError(null);
                    try {
                      await api.request("/api/v1/producers/attach/", {
                        method: "POST",
                        workspace,
                        body: { producer_id: c.id, relationship_type: "member", membership_number: np?.membership.trim() ?? "" },
                      });
                      const [first, ...rest] = c.display_name.split(" ");
                      update({ producer: { id: c.id, first_name: first ?? "", last_name: rest.join(" "), locality_text: c.locality }, newProducer: null, producerRef: null });
                      setCandidates(null);
                    } catch (e) {
                      setError(e instanceof NetworkError ? "Le rattachement demande le réseau." : e instanceof ApiError ? e.message : "Une erreur est survenue.");
                    } finally {
                      setBusy(false);
                    }
                  }}
                />
              ) : null}
            </View>
          ))}
          <Button
            label="Ce n'est pas lui : créer une nouvelle fiche"
            variant="secondary"
            loading={busy}
            onPress={() => {
              setCandidates(null);
              void finish(true);
            }}
          />
        </Card>
      ) : null}

      <Row art="farmer" title="Producteur" value={personal ? "Vous" : who || "—"} sub={np && !d.producer ? "Nouveau, enregistré avec la parcelle" : undefined} onEdit={personal ? undefined : () => go(0)} />
      <Row
        art="route"
        title="Contour"
        value={`${d.name.trim() || "Parcelle sans nom"} · ${contour}`}
        sub={d.photos?.length ? `${d.photos.length} photo${d.photos.length > 1 ? "s" : ""}` : undefined}
        onEdit={() => go(1)}
      />
      <Row
        art="place"
        title={personal ? "Propriétaire" : "Foncier"}
        value={owner}
        sub={d.documents?.length ? `${d.documents.length} document${d.documents.length > 1 ? "s" : ""}` : undefined}
        onEdit={() => go(2)}
      />
      {personal ? null : (
        <Row
          art="water"
          title="Sol et eau"
          value={siteLine || "À compléter plus tard"}
          todo={soilCheck.filled ? undefined : "Mesure du sol à faire"}
          sub={soilCheck.filled ? `Mesure du sol : ${soilCheck.filled} valeur${soilCheck.filled > 1 ? "s" : ""}` : undefined}
          onEdit={() => go(3)}
        />
      )}
      <Row art="cycle" title="Cultures" value={cropsSummary(d.crops ?? [], cropNames)} onEdit={() => go(4)} />
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 4 }}>
        <CloudUpload size={16} color={colors.muted} strokeWidth={2.2} />
        <T style={{ color: colors.muted, fontSize: 13 }}>Fonctionne sans réseau</T>
      </View>
    </StepShell>
  );
}

function Row({
  art,
  title,
  value,
  sub,
  todo,
  onEdit,
}: {
  art: FieldArtKind;
  title: string;
  value: string;
  sub?: string;
  todo?: string;
  onEdit?: () => void;
}) {
  return (
    <RowCard>
      <View style={styles.rowArt}>
        <FieldArt kind={art} size={32} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T style={{ fontSize: 13, color: colors.muted }}>{title}</T>
        <T style={{ fontSize: 16, fontWeight: "600" }}>{value}</T>
        {sub ? <T style={{ fontSize: 13, color: colors.muted }}>{sub}</T> : null}
        {todo ? (
          <View style={styles.todo}>
            <T style={{ color: colors.warning, fontSize: 12, fontWeight: "700" }}>{todo}</T>
          </View>
        ) : null}
      </View>
      {onEdit ? (
        <Pressable onPress={onEdit} accessibilityRole="button" accessibilityLabel={`Modifier : ${title}`} hitSlop={6} style={styles.edit}>
          <Pencil size={18} color={colors.forest} strokeWidth={2.2} />
        </Pressable>
      ) : null}
    </RowCard>
  );
}

/** Partage du lien AgroID (fiche publique de la parcelle) ; sinon copie du lien. */
async function shareAgroid(agroid: string, name: string) {
  if (Platform.OS !== "web" || typeof window === "undefined") return;
  const url = agroidUrl(agroid);
  const nav = window.navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
  try {
    if (nav.share) await nav.share({ title: `AgroID ${agroid}`, text: `${name || "Parcelle"} · AgroID ${agroid}`, url });
    else await nav.clipboard?.writeText(url);
  } catch {
    /* partage annulé */
  }
}

const styles = StyleSheet.create({
  rowArt: { width: 48, height: 48, borderRadius: 16, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  resumed: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: radius.md, backgroundColor: colors.brand50 },
  candidate: { flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: radius.sm, backgroundColor: colors.canvas },
  doneBadge: { width: 76, height: 76, borderRadius: 38, alignItems: "center", justifyContent: "center", backgroundColor: "#fff" },
  agroid: { fontSize: 20, letterSpacing: 1, color: colors.forest },
  idCard: { backgroundColor: colors.canvas, borderRadius: 30, overflow: "hidden", shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 24, shadowOffset: { width: 0, height: 10 }, elevation: 8 },
  idBand: { backgroundColor: colors.deep, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 18, paddingVertical: 14 },
  idLogo: { width: 38, height: 38, borderRadius: 12, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  idBody: { padding: 22, alignItems: "center", gap: 16 },
  qrFrame: { padding: 12, borderRadius: 24, backgroundColor: "#fff", borderWidth: 2, borderColor: colors.brand100 },
  codePill: { backgroundColor: colors.brand50, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 8 },
  qrWait: { width: 228, height: 200, alignItems: "center", justifyContent: "center", gap: 10 },
  idFacts: { alignSelf: "stretch", borderTopWidth: 1.5, borderStyle: "dashed", borderTopColor: colors.lineStrong, paddingTop: 14, gap: 4 },
  shareBtn: { width: 56, height: 56, borderRadius: 28, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center" },
  todo: { alignSelf: "flex-start", marginTop: 4, height: 24, paddingHorizontal: 8, borderRadius: 999, backgroundColor: colors.warningBg, justifyContent: "center" },
  edit: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  gold: { height: 64, borderRadius: 22, backgroundColor: colors.gold, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
});
