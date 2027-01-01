import { Redirect, useRouter } from "expo-router";
import {
  AlertTriangle,
  Calendar,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  CloudUpload,
  Hash,
  MapPin,
  MessageSquare,
  Mic,
  Phone,
  Fingerprint,
  Route,
  Share2,
  ShieldCheck,
  Sprout,
  Square,
  User,
  Users,
} from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Image, Linking, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconBox } from "@/components/agent-ui";
import { ChipPick, IconField, Label, RowCard, Toggle } from "@/components/enrolment/kit";
import { StepShell } from "@/components/enrolment/step-shell";
import { Alert, T } from "@/components/ui";
import { VoiceBubble } from "@/components/voice-bubble";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { confirmAction } from "@/lib/confirm";
import { LANGUAGE_LABELS } from "@/lib/labels";
import { formColumn } from "@/lib/layout";
import { submit as submitOp } from "@/lib/outbox";
import { type LocalFile, attachmentBody, isPhotoSupported, previewUri, takePhoto } from "@/lib/photos";
import {
  type Consents,
  EMPTY_PRODUCER,
  type ProducerForm,
  cardText,
  consentPayload,
  duplicateQuery,
  identityError,
  phoneE164,
  producerPayload,
  smsLink,
} from "@/lib/producer-enrol";
import { useSession } from "@/lib/session";
import { type Recorder, type Recording, canRecord, clock, startRecording, toBase64 } from "@/lib/voice-recorder";
import { colors, shadow } from "@/theme";
import { StatusLight } from "@/lib/status-bar";

type Candidate = {
  id: string;
  display_name: string;
  locality: string;
  phone_hint: string;
  in_organization: boolean;
  can_attach: boolean;
};

type Done = { id: string; code: string | null; pending: boolean; name: string; locality: string; phone: string; photo: string | null };

const STEPS = ["Identité", "Accords", "Carte"] as const;
const BARS = [8, 14, 22, 12, 26, 18, 10, 24, 28, 16, 12, 22, 26, 14];

/**
 * Enrôlement d'un producteur par l'agent (lot 19F), en trois temps : identité (doublons
 * signalés pendant la saisie), accords (données, SMS, coopérative, accord à voix haute),
 * puis sa carte producteur. Fonctionne sans réseau : tout part avec la file d'envoi.
 */
export default function NewProducerScreen() {
  const { status, workspace, expire, me } = useSession();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [f, setF] = useState<ProducerForm>(EMPTY_PRODUCER);
  const [more, setMore] = useState(false);
  const [photo, setPhoto] = useState<LocalFile | null>(null);
  const [consents, setConsents] = useState<Consents>({ dataUse: true, sms: true, coopSharing: true, photo: true });
  const [voice, setVoice] = useState<Recording | null>(null);
  const [elapsed, setElapsed] = useState<number | null>(null);
  const recorder = useRef<Recorder | null>(null);
  const [proposed, setProposed] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const set = (patch: Partial<ProducerForm>) => setF((cur) => ({ ...cur, ...patch }));
  const orgName = me?.memberships.find((m) => m.workspace === workspace)?.organization_name;

  // Numéro d'adhérent proposé (attribué à l'enregistrement si le champ reste vide).
  useEffect(() => {
    if (!workspace) return;
    api
      .request<{ proposed: string }>("/api/v1/producers/membership-number/", { workspace })
      .then((d) => setProposed(d.proposed))
      .catch(() => setProposed(null));
  }, [workspace]);

  // Doublons signalés pendant la saisie (avec le réseau ; sinon, au moment de l'envoi).
  const query = duplicateQuery(f);
  const queryKey = query ? new URLSearchParams(query).toString() : "";
  useEffect(() => {
    if (!workspace || !queryKey) {
      setCandidates([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      api
        .request<{ candidates: Candidate[] }>(`/api/v1/producers/duplicates/?${queryKey}`, { workspace })
        .then((r) => !cancelled && setCandidates(r.candidates))
        .catch(() => undefined);
    }, 500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [workspace, queryKey]);

  useEffect(() => () => recorder.current?.cancel(), []);

  if (status !== "signedIn") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const shown = candidates.filter((c) => !dismissed.includes(c.id));
  const hasPhone = Boolean(phoneE164(f.phone));
  const fullName = `${f.first.trim()} ${f.last.trim()}`.trim();

  const leave = () => (router.canGoBack() ? router.back() : router.replace("/producteurs"));
  const close = () => {
    if (!f.first && !f.last && !f.phone) return leave();
    confirmAction("Quitter ?", "La saisie de ce producteur sera perdue.", "Quitter", leave);
  };
  const back = () => {
    setError(null);
    if (step > 0) setStep(step - 1);
    else close();
  };

  async function fail(e: unknown) {
    if (e instanceof SessionExpiredError) return expire();
    if (e instanceof NetworkError) return setError("Cette action demande le réseau. Réessayez dès qu'il revient.");
    if (e instanceof ApiError && e.status === 403) return setError("Votre rôle ne permet pas d'enregistrer un producteur.");
    setError(e instanceof ApiError ? e.message : "Une erreur est survenue.");
  }

  async function itsThem(c: Candidate) {
    if (c.in_organization) {
      router.replace({ pathname: "/producteurs/[id]", params: { id: c.id } });
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.request("/api/v1/producers/attach/", {
        method: "POST",
        workspace,
        body: { producer_id: c.id, relationship_type: "member", membership_number: f.membership.trim() },
      });
      router.replace({ pathname: "/producteurs/[id]", params: { id: c.id } });
    } catch (e) {
      await fail(e);
    } finally {
      setBusy(false);
    }
  }

  async function record() {
    setError(null);
    if (elapsed !== null) {
      recorder.current?.stop();
      return;
    }
    try {
      setVoice(null);
      setElapsed(0);
      recorder.current = await startRecording(setElapsed, (r) => {
        setVoice(r);
        setElapsed(null);
      });
    } catch {
      setElapsed(null);
      setError("Micro indisponible : autorisez le micro dans le navigateur.");
    }
  }

  async function create() {
    setError(null);
    setBusy(true);
    try {
      const confirmNew = dismissed.length > 0;
      let sent;
      try {
        sent = await submitOp(api, {
          workspace: workspace as string,
          entity_type: "producer",
          params: {},
          label: [fullName, f.locality.trim()].filter(Boolean).join(" · "),
          payload: producerPayload(f, consents, confirmNew),
        });
      } catch (e) {
        if (e instanceof ApiError && e.status === 409) {
          setCandidates(((e.body as { candidates?: Candidate[] }) ?? {}).candidates ?? []);
          setDismissed([]);
          setStep(0);
          setError("Ce producteur existe peut-être déjà : vérifiez avec lui.");
          return;
        }
        throw e;
      }
      const ref = sent.kind === "applied" ? sent.id : `@op:${sent.op.id}`;
      const audio = voice ? { data: await toBase64(voice.blob), mime: voice.mime, seconds: voice.seconds } : null;
      await submitOp(api, {
        workspace: workspace as string,
        entity_type: "producer_consent",
        params: { producer: ref },
        payload: consentPayload(consents, hasPhone, audio),
        label: `Accords · ${fullName}`,
      }).catch((e) => {
        if (e instanceof SessionExpiredError) throw e;
      });
      if (photo && consents.photo) {
        await submitOp(api, {
          workspace: workspace as string,
          entity_type: "attachment",
          params: {},
          payload: attachmentBody(photo, "photo_producer", { producer: ref }, { consent: true }),
          label: `Photo du producteur · ${fullName}`,
        }).catch((e) => {
          if (e instanceof SessionExpiredError) throw e;
        });
      }
      setDone({
        id: ref,
        code: sent.kind === "applied" ? String(sent.result.producer_code ?? "") || null : null,
        pending: sent.kind !== "applied",
        name: fullName,
        locality: f.locality.trim(),
        phone: phoneE164(f.phone),
        photo: photo ? previewUri(photo) : null,
      });
      setStep(2);
    } catch (e) {
      await fail(e);
    } finally {
      setBusy(false);
    }
  }

  if (done) return <ProducerCard done={done} orgName={orgName} />;

  // ── 1. Identité ─────────────────────────────────────────────────────────
  if (step === 0) {
    const problem = identityError(f);
    return (
      <StepShell
        steps={STEPS}
        step={0}
        kicker="Nouveau producteur"
        title="Identité"
        icon={User}
        onBack={back}
        onClose={close}
        next={{
          label: "Suivant",
          onPress: () => {
            setError(null);
            setStep(1);
          },
          disabled: Boolean(problem) || shown.length > 0,
          reason: shown.length ? "Répondez d'abord : est-ce la même personne ?" : problem,
        }}
      >
        {error ? <Alert>{error}</Alert> : null}
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Pressable
            onPress={async () => {
              const shot = await takePhoto().catch(() => null);
              if (shot) setPhoto(shot);
            }}
            disabled={!isPhotoSupported()}
            accessibilityRole="button"
            accessibilityLabel={photo ? "Reprendre sa photo" : "Prendre sa photo"}
            style={[styles.photo, photo && { borderStyle: "solid", borderColor: colors.leaf }]}
          >
            {photo ? (
              <Image source={{ uri: previewUri(photo) }} style={styles.photoImg} accessibilityIgnoresInvertColors />
            ) : (
              <>
                <Camera size={30} color={colors.forest} strokeWidth={1.9} />
                <T style={{ color: colors.forest, fontSize: 13, fontWeight: "700" }}>Photo</T>
              </>
            )}
          </Pressable>
          <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
            <IconField Icon={User} label="Prénom" value={f.first} onChangeText={(first) => set({ first })} autoCapitalize="words" placeholder="Awa" />
            <IconField Icon={User} label="Nom" value={f.last} onChangeText={(last) => set({ last })} autoCapitalize="words" placeholder="Diop" />
          </View>
        </View>
        <IconField
          Icon={Phone}
          label="Téléphone (facultatif)"
          value={f.phone}
          onChangeText={(phone) => set({ phone })}
          keyboardType="phone-pad"
          placeholder="77 123 45 67"
          end={<T style={{ color: colors.muted, fontWeight: "700" }}>+221</T>}
        />

        {shown.map((c) => (
          <View key={c.id} style={styles.dup}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <AlertTriangle size={20} color={colors.warning} strokeWidth={2.2} />
              <T style={{ flex: 1, color: colors.warning, fontSize: 15, fontWeight: "700" }}>
                Déjà connu : {c.display_name}
                {c.locality ? `, ${c.locality}` : ""}
                {c.phone_hint ? ` (tél. ${c.phone_hint})` : ""}
              </T>
            </View>
            <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
              {c.in_organization || c.can_attach ? (
                <Pressable onPress={() => void itsThem(c)} disabled={busy} accessibilityRole="button" style={[styles.dupBtn, { backgroundColor: colors.warning }]}>
                  <T style={{ color: "#fff", fontWeight: "700" }}>{c.in_organization ? "Ouvrir sa fiche" : "Même personne : rattacher"}</T>
                </Pressable>
              ) : null}
              <Pressable onPress={() => setDismissed((d) => [...d, c.id])} accessibilityRole="button" style={[styles.dupBtn, { backgroundColor: colors.canvas }]}>
                <T style={{ color: colors.warning, fontWeight: "700" }}>Autre personne</T>
              </Pressable>
            </View>
          </View>
        ))}

        <View style={{ flexDirection: "row", gap: 8 }}>
          <View style={[styles.sex, { flex: 1.2 }]} accessibilityRole="radiogroup" accessibilityLabel="Sexe">
            {(
              [
                ["female", "Femme"],
                ["male", "Homme"],
              ] as const
            ).map(([v, label]) => (
              <Pressable
                key={v}
                onPress={() => set({ sex: f.sex === v ? "" : v })}
                accessibilityRole="radio"
                accessibilityState={{ selected: f.sex === v }}
                style={[styles.sexBtn, f.sex === v && { backgroundColor: colors.forest }]}
              >
                <T style={{ fontSize: 16, fontWeight: "700", color: f.sex === v ? "#fff" : colors.muted }}>{label}</T>
              </Pressable>
            ))}
          </View>
          <View style={{ flex: 1 }}>
            <IconField Icon={Calendar} label="Naissance" value={f.year} onChangeText={(year) => set({ year })} keyboardType="number-pad" maxLength={4} placeholder="1985" />
          </View>
        </View>
        <IconField Icon={MapPin} label="Village" value={f.locality} onChangeText={(locality) => set({ locality })} placeholder="Guédé-Chantier" />

        <Pressable onPress={() => setMore(!more)} accessibilityRole="button" accessibilityState={{ expanded: more }} style={styles.more}>
          <T style={{ flex: 1, color: colors.forest, fontWeight: "700" }}>Ménage, section, n° d&apos;adhérent, langue</T>
          {more ? <ChevronUp size={20} color={colors.forest} /> : <ChevronDown size={20} color={colors.forest} />}
        </Pressable>
        {more ? (
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <View style={{ flex: 1 }}>
                <IconField Icon={Users} label="Ménage" value={f.household} onChangeText={(household) => set({ household })} keyboardType="number-pad" maxLength={3} placeholder="Personnes" />
              </View>
              <View style={{ flex: 1 }}>
                <IconField Icon={Users} label="Actifs aux champs" value={f.workers} onChangeText={(workers) => set({ workers })} keyboardType="number-pad" maxLength={3} placeholder="Dont" />
              </View>
            </View>
            <IconField Icon={Users} label="Section ou groupement" value={f.section} onChangeText={(section) => set({ section })} placeholder="Section de Guédé-Chantier" />
            <IconField
              Icon={Hash}
              label="N° d'adhérent"
              value={f.membership}
              onChangeText={(membership) => set({ membership })}
              autoCapitalize="characters"
              placeholder={proposed ? `Auto : ${proposed}` : "Attribué automatiquement"}
            />
            <Label>Langue</Label>
            <ChipPick label="Langue préférée" options={Object.entries(LANGUAGE_LABELS)} value={f.language} onChange={(language) => set({ language: language || "fr" })} clearable={false} />
          </View>
        ) : null}
      </StepShell>
    );
  }

  // ── 2. Accords ──────────────────────────────────────────────────────────
  const recording = elapsed !== null;
  const rows: { key: keyof Consents; Icon: typeof ShieldCheck; title: string; sub: string; locked?: boolean; hide?: boolean }[] = [
    { key: "dataUse", Icon: ShieldCheck, title: "Utilisation des données", sub: "Obligatoire", locked: true },
    { key: "sms", Icon: MessageSquare, title: "Conseils par SMS", sub: hasPhone ? "Alertes et conseils" : "Sans téléphone : pas de SMS", hide: false },
    { key: "coopSharing", Icon: Users, title: "Partage coopérative", sub: f.section.trim() || orgName || "Sa coopérative" },
    { key: "photo", Icon: Camera, title: "Photo sur sa fiche", sub: "Vue par l'organisation", hide: !photo },
  ];
  return (
    <StepShell
      steps={STEPS}
      step={1}
      kicker="Nouveau producteur"
      title="Accords"
      icon={ShieldCheck}
      onBack={back}
      onClose={close}
      next={{ label: "Créer sa carte", onPress: () => void create(), loading: busy, disabled: recording, reason: "Arrêtez d'abord l'enregistrement." }}
    >
      {error ? <Alert>{error}</Alert> : null}
      {rows
        .filter((r) => !r.hide)
        .map((r) => {
          const value = r.key === "sms" ? hasPhone && consents.sms : consents[r.key];
          return (
            <RowCard key={r.key}>
              <IconBox Icon={r.Icon} tone="forest" size={46} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T style={{ fontSize: 16, fontWeight: "700" }}>{r.title}</T>
                <T style={{ fontSize: 13, fontWeight: "700", color: colors.muted }} numberOfLines={1}>
                  {r.sub}
                </T>
              </View>
              <Toggle
                label={r.title}
                value={value}
                locked={r.locked || (r.key === "sms" && !hasPhone)}
                onChange={(v) => setConsents((c) => ({ ...c, [r.key]: v }))}
              />
            </RowCard>
          );
        })}

      <View style={styles.voice}>
        <Pressable
          onPress={() => void record()}
          disabled={!canRecord()}
          accessibilityRole="button"
          accessibilityLabel={recording ? "Arrêter l'enregistrement" : voice ? "Réenregistrer son accord" : "Enregistrer son accord"}
          style={[styles.mic, { backgroundColor: recording ? colors.danger : colors.gold }, !canRecord() && { opacity: 0.4 }]}
        >
          {recording ? <Square size={28} color="#fff" fill="#fff" /> : <Mic size={32} color={colors.night} strokeWidth={2} />}
        </Pressable>
        <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
          <T style={{ color: "#fff", fontSize: 16, fontWeight: "700" }}>Accord à voix haute</T>
          {recording ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 3, height: 26 }} aria-hidden>
                {BARS.map((h, i) => (
                  <View key={i} style={{ width: 3, height: h, borderRadius: 2, backgroundColor: colors.gold, opacity: (i + Math.floor((elapsed ?? 0) * 4)) % 3 ? 1 : 0.5 }} />
                ))}
              </View>
              <T style={{ color: colors.onForestMuted, fontWeight: "700" }}>{clock(elapsed ?? 0)}</T>
            </View>
          ) : voice ? (
            <VoiceBubble url={voice.url} seconds={voice.seconds} tint={colors.gold} dark />
          ) : (
            <T style={{ color: colors.onForestMuted, fontSize: 13, fontWeight: "700" }}>
              {canRecord() ? "Le producteur dit « oui », dans sa langue" : "Micro indisponible sur cet appareil"}
            </T>
          )}
        </View>
      </View>
    </StepShell>
  );
}

/** Initiales pour la carte sans photo (« Awa Diop » → « AD »). */
function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

/** Écran final : la carte producteur, à envoyer par SMS, partager ou imprimer. */
function ProducerCard({ done, orgName }: { done: Done; orgName?: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [note, setNote] = useState<string | null>(null);
  const text = done.code ? cardText(done.name.split(" ")[0] ?? done.name, done.code, orgName) : "";
  const web = Platform.OS === "web" && typeof window !== "undefined";

  const share = async () => {
    if (!done.code) return;
    const nav = web ? (window.navigator as Navigator & { share?: (d: ShareData) => Promise<void> }) : null;
    try {
      if (nav?.share) await nav.share({ title: `Carte PEST AI · ${done.name}`, text });
      else if (nav?.clipboard) {
        await nav.clipboard.writeText(text);
        setNote("Texte copié : collez-le dans un message.");
      }
    } catch {
      /* partage annulé */
    }
  };

  const actions = [
    { Icon: MessageSquare, label: "SMS", onPress: () => void Linking.openURL(smsLink(done.phone, text)), off: !done.code || !done.phone },
    { Icon: Share2, label: "Partager", onPress: () => void share(), off: !done.code },
  ];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.forest }} contentContainerStyle={[formColumn, { paddingTop: insets.top + 18, paddingBottom: insets.bottom + 24, paddingHorizontal: 20, gap: 18 }]}>
      <StatusLight />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        {done.pending ? <CloudUpload size={26} color={colors.gold} /> : <Check size={26} color={colors.gold} strokeWidth={2.6} />}
        <T style={{ color: "#fff", fontSize: 24, fontWeight: "700", flex: 1 }} accessibilityRole="header">
          {done.pending ? "Gardé sur le téléphone" : "C'est fait"}
        </T>
      </View>

      <View style={styles.card} accessible accessibilityLabel={`Carte producteur de ${done.name}${done.code ? `, identifiant ${done.code}` : ""}`}>
        <View style={styles.cardBand}>
          <View style={styles.cardLogo}>
            <Sprout size={18} color={colors.forest} strokeWidth={2.4} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T style={{ color: "#fff", fontSize: 15, fontWeight: "600" }}>Carte producteur</T>
            <T style={{ color: colors.onForestMuted, fontSize: 12 }} numberOfLines={1}>
              {orgName ? `PEST AI · ${orgName}` : "PEST AI"}
            </T>
          </View>
        </View>
        <View style={styles.cardBody}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, alignSelf: "stretch" }}>
            <View style={styles.avatar}>
              {done.photo ? (
                <Image source={{ uri: done.photo }} style={{ width: "100%", height: "100%" }} accessibilityIgnoresInvertColors />
              ) : (
                <T style={{ fontSize: 22, fontWeight: "600", color: colors.forest }}>{initials(done.name)}</T>
              )}
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T style={{ fontSize: 20, fontWeight: "600" }} numberOfLines={2}>
                {done.name}
              </T>
              {done.locality ? <T style={{ fontSize: 14, color: colors.muted }}>{done.locality}</T> : null}
            </View>
          </View>
          {done.code ? (
            <View style={styles.codeBox}>
              <T style={{ fontSize: 13, color: colors.muted }}>Identifiant producteur</T>
              <T mono style={{ fontSize: 20, letterSpacing: 1, color: colors.forest }} accessibilityLabel={`Identifiant ${done.code}`} selectable>
                {done.code}
              </T>
            </View>
          ) : (
            <View style={styles.qrWait}>
              <CloudUpload size={36} color={colors.lineStrong} />
              <T style={{ color: colors.muted, textAlign: "center", fontWeight: "500" }}>L&apos;identifiant s&apos;affichera après l&apos;envoi, au retour du réseau.</T>
            </View>
          )}
          {/* Seule la parcelle reçoit un QR code (AgroID) : on invite à l'enrôler tout de suite. */}
          <View style={styles.nextHint}>
            <Fingerprint size={20} color={colors.forest} />
            <T style={{ flex: 1, fontSize: 14, color: colors.ink, lineHeight: 20 }}>
              Le QR code est donné à chaque parcelle : enrôlez son champ pour créer son AgroID.
            </T>
          </View>
        </View>
      </View>

      <View style={{ flexDirection: "row", justifyContent: "space-around" }}>
        {actions.map((a) => (
          <Pressable key={a.label} onPress={a.onPress} disabled={a.off} accessibilityRole="button" style={[{ alignItems: "center", gap: 6 }, a.off && { opacity: 0.35 }]}>
            <View style={styles.shareBtn}>
              <a.Icon size={24} color="#fff" strokeWidth={2} />
            </View>
            <T style={{ color: "#fff", fontSize: 13, fontWeight: "700" }}>{a.label}</T>
          </Pressable>
        ))}
      </View>
      {note ? <T style={{ color: colors.onForestMuted, textAlign: "center", fontWeight: "700" }}>{note}</T> : null}

      <View style={{ gap: 10, marginTop: 6 }}>
        <Pressable
          onPress={() => router.replace({ pathname: "/parcelles/nouvelle", params: { producteur: done.id } })}
          accessibilityRole="button"
          style={({ pressed }) => [styles.gold, pressed && { opacity: 0.85 }]}
        >
          <Route size={24} color={colors.night} strokeWidth={2} />
          <T style={{ color: colors.night, fontSize: 18, fontWeight: "600" }}>Enrôler sa parcelle (AgroID)</T>
        </Pressable>
        <Pressable
          onPress={() => (done.pending ? router.replace("/producteurs") : router.replace({ pathname: "/producteurs/[id]", params: { id: done.id, nouveau: "1" } }))}
          accessibilityRole="button"
          style={{ height: 52, alignItems: "center", justifyContent: "center" }}
        >
          <T style={{ color: "#fff", fontSize: 16, fontWeight: "700" }}>Terminer</T>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  photo: {
    width: 112,
    height: 128,
    borderRadius: 24,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: "#B7C9BD",
    backgroundColor: colors.canvas,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    overflow: "hidden",
  },
  photoImg: { width: "100%", height: "100%" },
  dup: { borderRadius: 20, backgroundColor: colors.warningBg, padding: 14 },
  dupBtn: { flex: 1, minHeight: 44, borderRadius: 14, alignItems: "center", justifyContent: "center", paddingHorizontal: 10 },
  sex: { height: 60, borderRadius: 20, backgroundColor: colors.canvas, flexDirection: "row", gap: 4, padding: 4, ...shadow.card },
  sexBtn: { flex: 1, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  more: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48, paddingHorizontal: 4 },
  voice: { marginTop: 6, borderRadius: 24, backgroundColor: colors.night, padding: 16, flexDirection: "row", alignItems: "center", gap: 14 },
  mic: { width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center" },
  card: { backgroundColor: colors.canvas, borderRadius: 28, overflow: "hidden", marginHorizontal: 8 },
  cardBand: { backgroundColor: colors.deep, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 12 },
  cardLogo: { width: 32, height: 32, borderRadius: 10, backgroundColor: colors.lime, alignItems: "center", justifyContent: "center" },
  cardBody: { padding: 18, alignItems: "center", gap: 14 },
  avatar: { width: 56, height: 56, borderRadius: 18, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  codePill: { backgroundColor: colors.brand50, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 6 },
  qrWait: { alignSelf: "stretch", paddingVertical: 18, alignItems: "center", justifyContent: "center", gap: 10 },
  codeBox: { alignSelf: "stretch", alignItems: "center", gap: 4, backgroundColor: colors.brand50, borderRadius: 18, paddingVertical: 14 },
  nextHint: { alignSelf: "stretch", flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.surface, borderRadius: 16, padding: 12 },
  shareBtn: { width: 56, height: 56, borderRadius: 28, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center" },
  gold: { height: 64, borderRadius: 22, backgroundColor: colors.gold, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
});
