import { useRouter } from "expo-router";
import type { LucideIcon } from "lucide-react-native";
import {
  Bug,
  Camera,
  Check,
  Clock,
  Eye,
  Hand,
  Package,
  Pause,
  Phone,
  Play,
  Repeat,
  ShieldAlert,
  ShieldCheck,
  Wheat,
  Wind,
} from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { gestures } from "@/components/diag-ui";
import { FieldReportCard, PrecautionCard } from "@/components/diag-prudence";
import { HeroCard, PageHeader, Section } from "@/components/producer-ui";
import { Alert, T } from "@/components/ui";
import { ApiError, SessionExpiredError } from "@/lib/api";
import { canPlayAudio } from "@/lib/advice-audio";
import { api } from "@/lib/client";
import { type VoiceState, useDiagnosticVoice } from "@/lib/diagnostic-voice";
import { formColumn } from "@/lib/layout";
import { cachedGet } from "@/lib/offline-cache";
import { submit as submitOp } from "@/lib/outbox";
import { doseForField } from "@/lib/producer-diag";
import { markThreadSeen } from "@/lib/producer-messages";
import type { components } from "@/lib/schema";
import { colors, shadow, radius } from "@/theme";

type Diagnostic = components["schemas"]["Diagnostic"];
type ContactOrg = components["schemas"]["ContactOrg"];

/** Nouvel essai tant que Fary regarde la photo : toutes les 5 s, trois minutes au plus. */
const POLL_MS = 5000;
const POLL_MAX = 36;

/**
 * Le diagnostic vu par le producteur (lot 20C ; épuré le 01/01/2027) : pendant l'analyse, l'écran
 * se met à jour tout seul ; ensuite, un gros bouton « Écouter » lit ce que l'écran affiche (les
 * premiers gestes quand l'IA est sûre, 75 % et plus, jamais de produit ; puis la réponse de
 * l'agronome avec la dose pour tout son champ) et « J'ai traité ». Les pistes de l'IA et ses
 * pourcentages ne sont montrés qu'à l'agent.
 */
export function ProducerDiagnostic({
  d,
  workspace,
  onReload,
  onExpired,
}: {
  d: Diagnostic;
  workspace: string;
  onReload: (network?: boolean) => Promise<void> | void;
  onExpired: () => void;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [agentPhone, setAgentPhone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [queued, setQueued] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const voice = useDiagnosticVoice(d.id, d.status, workspace, onExpired);
  const analysing = d.status === "queued" || d.status === "analysing";

  const reload = useRef(onReload);
  reload.current = onReload;
  useEffect(() => {
    if (!analysing) return;
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      if (tries > POLL_MAX) clearInterval(timer);
      else void reload.current();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [analysing]);

  useEffect(() => {
    void cachedGet<ContactOrg[]>(api, "/api/v1/me/contacts/", { workspace })
      .then((r) =>
        setAgentPhone(r.data.flatMap((o) => o.agents)[0]?.phone ?? null),
      )
      .catch(() => undefined);
  }, [workspace]);

  // Lot 20D : la réponse ouverte n'est plus « nouvelle » dans Messages.
  useEffect(() => {
    if (d.status === "validated" || d.status === "rejected")
      void markThreadSeen(`diag:${d.id}`, d.reviewed_at ?? d.created_at);
  }, [d.id, d.status, d.reviewed_at, d.created_at]);

  const back = () =>
    router.canGoBack() ? router.back() : router.replace("/aide");
  const answered = d.status === "validated" && d.issue;
  const area = d.parcel_area_ha != null ? Number(d.parcel_area_ha) : null;
  const place = [d.crop, d.parcel.local_name || d.parcel.agroid]
    .filter(Boolean)
    .join(" · ");

  async function treated() {
    setBusy(true);
    setError(null);
    try {
      const sent = await submitOp(api, {
        workspace,
        entity_type: "diagnostic_treated",
        params: { diagnostic: d.id },
        payload: { treated_on: new Date().toISOString().slice(0, 10) },
        label: `Traitement fait · ${d.issue?.name_fr ?? "diagnostic"}`,
      });
      setQueued(sent.kind !== "applied");
      await onReload(sent.kind === "applied");
    } catch (e) {
      if (e instanceof SessionExpiredError) return onExpired();
      setError(
        e instanceof ApiError ? e.message : "Enregistrement impossible.",
      );
    } finally {
      setBusy(false);
    }
  }

  // ── Réponse de l'agronome ──────────────────────────────────────────────
  if (answered) {
    const product = d.products[0];
    const forField = product ? doseForField(product.dose, area) : null;
    const done = Boolean(d.treated_at) || queued;
    const steps = [
      ...gestures(d.advice),
      ...gestures(d.protocol?.cultural_control),
    ];
    return (
      <View style={{ flex: 1, backgroundColor: colors.surface }}>
        <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
          <PageHeader title="Réponse de l'agronome" back={back} />
          <View style={[formColumn, { paddingHorizontal: 18 }]}>
            <HeroCard style={{ gap: 16 }}>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 16 }}
              >
                <View style={styles.issue}>
                  <Bug size={38} color={colors.gold} strokeWidth={1.8} />
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
                  <T style={styles.title} numberOfLines={2}>
                    {d.issue?.name_fr}
                  </T>
                  <View style={styles.verified}>
                    <ShieldCheck
                      size={14}
                      color={colors.night}
                      strokeWidth={2.4}
                    />
                    <T
                      style={{
                        color: colors.night,
                        fontSize: 12,
                        fontWeight: "500",
                      }}
                    >
                      Vérifié par l&apos;agronome
                    </T>
                  </View>
                </View>
              </View>
              {place ? <T style={styles.sub}>{place}</T> : null}
              <Listen voice={voice} label="Écouter la réponse" />
            </HeroCard>
          </View>

          <View
            style={[
              formColumn,
              { paddingHorizontal: 18, marginTop: 16, gap: 12 },
            ]}
          >
            {error ? <Alert>{error}</Alert> : null}
            {product ? (
              <View style={styles.card}>
                <Row
                  Icon={Package}
                  big={forField ?? product.dose}
                  sub={
                    forField
                      ? `Pour tout votre champ · ${product.name} (${product.dose})`
                      : product.name
                  }
                  first
                />
                {d.protocol?.treatment_duration ? (
                  <Row
                    Icon={Repeat}
                    big={d.protocol.treatment_duration}
                    sub="Durée du traitement"
                  />
                ) : null}
                {product.pre_harvest_days != null ? (
                  <Row
                    Icon={Wheat}
                    big={`Récolter après ${product.pre_harvest_days} jours`}
                    sub="Après le dernier traitement"
                  />
                ) : null}
              </View>
            ) : null}
            {product ? (
              <View
                style={{ flexDirection: "row", gap: 8 }}
                accessibilityLabel="Protégez-vous : gants, masque, lunettes, pas de vent"
              >
                {(
                  [
                    [Hand, "Gants"],
                    [ShieldAlert, "Masque"],
                    [Eye, "Lunettes"],
                    [Wind, "Sans vent"],
                  ] as const
                ).map(([Icon, label]) => (
                  <View key={label} style={styles.ppe}>
                    <Icon size={24} color={colors.danger} strokeWidth={2.2} />
                    <T
                      style={{
                        fontSize: 11,
                        fontWeight: "500",
                        color: colors.danger,
                      }}
                    >
                      {label}
                    </T>
                  </View>
                ))}
              </View>
            ) : null}
            {steps.length ? <Section>Ensuite</Section> : null}
            {steps.length ? (
              <View style={styles.card}>
                {steps.map((g, i) => (
                  <Row
                    key={`${i}-${g}`}
                    Icon={Check}
                    big={g}
                    first={i === 0}
                    small
                  />
                ))}
              </View>
            ) : null}
            {product?.safety_note ? (
              <T style={{ color: colors.muted, fontSize: 13, lineHeight: 19 }}>
                {product.safety_note}
              </T>
            ) : null}
          </View>
        </ScrollView>

        <View
          style={[
            styles.footer,
            { paddingBottom: Math.max(insets.bottom, 14) },
          ]}
        >
          <View style={[formColumn, { flexDirection: "row", gap: 10 }]}>
            {agentPhone ? (
              <Pressable
                onPress={() => void Linking.openURL(`tel:${agentPhone}`)}
                accessibilityRole="button"
                accessibilityLabel="Appeler mon agent"
                style={styles.call}
              >
                <Phone size={24} color={colors.forest} />
              </Pressable>
            ) : null}
            {done ? (
              <View style={[styles.cta, { backgroundColor: colors.brand50 }]}>
                <Check size={22} color={colors.success} strokeWidth={2.6} />
                <T
                  style={{
                    color: colors.success,
                    fontSize: 17,
                    fontWeight: "500",
                  }}
                >
                  {d.treated_at
                    ? `Traité le ${new Date(d.treated_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}`
                    : "Traité · envoi au retour du réseau"}
                </T>
              </View>
            ) : (
              <Pressable
                onPress={() => void treated()}
                disabled={busy}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.cta,
                  pressed && { opacity: 0.88 },
                ]}
              >
                {busy ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Check size={22} color="#fff" strokeWidth={2.6} />
                )}
                <T style={{ color: "#fff", fontSize: 18, fontWeight: "500" }}>
                  {product ? "J'ai traité" : "C'est fait"}
                </T>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    );
  }

  // ── Résultat fiable de l'IA (75 % et plus) : premiers gestes, sans produit ──
  if (d.provisional) {
    const first = gestures(d.provisional.advice).slice(0, 3);
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.surface }}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <PageHeader title="Résultat" back={back} />
        <View style={[formColumn, { paddingHorizontal: 18 }]}>
          <HeroCard style={{ gap: 14 }}>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 14 }}
            >
              <Image
                source={require("../../assets/brand/fary.png")}
                style={{ width: 64, height: 64 }}
                resizeMode="contain"
                accessibilityIgnoresInvertColors
              />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T style={styles.sub}>Fary pense que c&apos;est</T>
                <T style={styles.title} numberOfLines={2}>
                  {d.provisional.issue}
                </T>
              </View>
            </View>
            {place ? <T style={styles.sub}>{place}</T> : null}
            <Listen voice={voice} label="Écouter les conseils" />
          </HeroCard>
        </View>
        <View
          style={[
            formColumn,
            { paddingHorizontal: 18, marginTop: 16, gap: 12 },
          ]}
        >
          {first.length ? <Section>À faire maintenant</Section> : null}
          {first.length ? (
            <View style={styles.card}>
              {first.map((g, i) => (
                <Row
                  key={`${i}-${g}`}
                  Icon={Check}
                  big={g}
                  first={i === 0}
                  small
                />
              ))}
            </View>
          ) : null}
          <View style={styles.wait}>
            <ShieldAlert size={20} color={colors.warning} />
            <T
              style={{
                flex: 1,
                fontSize: 14.5,
                fontWeight: "500",
                color: colors.warning,
              }}
            >
              Le produit de traitement viendra de l&apos;agronome.
            </T>
          </View>
        </View>
      </ScrollView>
    );
  }

  // ── Rejet ──────────────────────────────────────────────────────────────
  if (d.status === "rejected") {
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.surface }}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <PageHeader title="Diagnostic" back={back} />
        <View style={[formColumn, { paddingHorizontal: 18 }]}>
          <HeroCard style={{ gap: 14 }}>
            <T style={styles.title}>Pas de diagnostic possible</T>
            <Listen voice={voice} label="Écouter" />
          </HeroCard>
        </View>
        <View
          style={[
            formColumn,
            { paddingHorizontal: 18, marginTop: 16, gap: 12 },
          ]}
        >
          <View style={[styles.card, { padding: 18 }]}>
            <T style={{ fontSize: 16, lineHeight: 23 }}>
              {d.advice ||
                "Reprenez une photo plus nette, de près, à la lumière du jour."}
            </T>
          </View>
          <Pressable
            onPress={() => router.replace("/maladie")}
            accessibilityRole="button"
            style={[styles.cta, { flex: 0, backgroundColor: colors.gold }]}
          >
            <Camera size={22} color={colors.night} />
            <T style={{ color: colors.night, fontSize: 17, fontWeight: "600" }}>
              Reprendre une photo
            </T>
          </Pressable>
        </View>
      </ScrollView>
    );
  }

  // ── Fary regarde, puis l'agronome ───────────────────────────────────────
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.surface }}
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
    >
      <PageHeader title="Diagnostic" back={back} />
      <View style={[formColumn, { paddingHorizontal: 18 }]}>
        <HeroCard
          style={{ gap: 10, alignItems: "center", paddingVertical: 28 }}
        >
          <Image
            source={require("../../assets/brand/fary.png")}
            style={{ width: 128, height: 128 }}
            resizeMode="contain"
            accessibilityLabel="Fary, la mascotte PEST AI"
          />
          <T style={[styles.title, { textAlign: "center" }]}>
            {analysing
              ? "Fary regarde votre photo"
              : "L'agronome regarde votre photo"}
          </T>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {analysing ? (
              <ActivityIndicator color={colors.onForestMuted} size="small" />
            ) : (
              <Clock size={16} color={colors.onForestMuted} />
            )}
            <T style={{ color: colors.onForestMuted, fontSize: 15 }}>
              {analysing ? "Quelques secondes…" : "Réponse sous 24 h"}
            </T>
          </View>
          {analysing ? null : <Listen voice={voice} label="Écouter" />}
        </HeroCard>
      </View>
      <View
        style={[formColumn, { paddingHorizontal: 18, marginTop: 16, gap: 12 }]}
      >
        {analysing ? null : d.precaution ? (
          <PrecautionCard precaution={d.precaution} />
        ) : (
          <>
            <Section>En attendant</Section>
            <View style={styles.card}>
              <Row
                Icon={ShieldAlert}
                big="N'utilisez aucun produit"
                first
                small
                tone="danger"
              />
              <Row Icon={Eye} big="Surveillez les plants voisins" small />
            </View>
          </>
        )}
        {!analysing && d.crop_check?.status !== "mismatch" ? (
          <FieldReportCard
            key={d.field_report?.at ?? "new"}
            d={d}
            workspace={workspace}
            onSaved={() => void onReload()}
            onExpired={onExpired}
          />
        ) : null}
      </View>
    </ScrollView>
  );
}

/** Gros bouton « Écouter » dans la carte verte : Fary lit ce que l'écran affiche. */
function Listen({
  voice,
  label,
}: {
  voice: { state: VoiceState; error: string | null; toggle: () => void };
  label: string;
}) {
  if (!canPlayAudio()) return null;
  const playing = voice.state === "playing";
  return (
    <View style={{ alignSelf: "stretch", gap: 6 }}>
      <Pressable
        onPress={() => void voice.toggle()}
        accessibilityRole="button"
        accessibilityLabel={playing ? "Arrêter la lecture" : label}
        style={({ pressed }) => [styles.listen, pressed && { opacity: 0.9 }]}
      >
        <View style={styles.play}>
          {voice.state === "loading" ? (
            <ActivityIndicator color={colors.night} />
          ) : playing ? (
            <Pause size={24} color={colors.night} fill={colors.night} />
          ) : (
            <Play
              size={24}
              color={colors.night}
              fill={colors.night}
              style={{ marginLeft: 3 }}
            />
          )}
        </View>
        <T
          style={{ flex: 1, color: "#fff", fontSize: 17, fontWeight: "500" }}
          numberOfLines={1}
        >
          {voice.state === "loading"
            ? "Fary prépare sa voix…"
            : playing
              ? "Fary vous parle"
              : label}
        </T>
        <View style={styles.wave} accessible={false}>
          {WAVE.map((h, i) => (
            <View
              key={i}
              style={[styles.bar, { height: h, opacity: playing ? 1 : 0.55 }]}
            />
          ))}
        </View>
      </Pressable>
      {voice.error ? (
        <T style={{ color: "#FFD27A", fontSize: 13.5, textAlign: "center" }}>
          {voice.error}
        </T>
      ) : null}
    </View>
  );
}

const WAVE = [8, 16, 11, 22, 14, 18, 9];

function Row({
  Icon,
  big,
  sub,
  first,
  small,
  tone,
}: {
  Icon: LucideIcon;
  big: string;
  sub?: string;
  first?: boolean;
  small?: boolean;
  tone?: "danger";
}) {
  return (
    <View
      style={[
        styles.row,
        !first && { borderTopWidth: 1, borderTopColor: colors.line },
      ]}
    >
      <View
        style={[
          styles.rIcon,
          tone === "danger" && { backgroundColor: colors.dangerBg },
        ]}
      >
        <Icon
          size={22}
          color={tone === "danger" ? colors.danger : colors.forest}
          strokeWidth={2}
        />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T
          style={{
            fontSize: small ? 15 : 19,
            fontWeight: "500",
            lineHeight: small ? 21 : 24,
          }}
        >
          {big}
        </T>
        {sub ? (
          <T style={{ fontSize: 13, fontWeight: "500", color: colors.muted }}>
            {sub}
          </T>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { color: "#fff", fontSize: 24, fontWeight: "500" },
  sub: {
    color: colors.onForestMuted,
    fontSize: 14,
    fontWeight: "500",
    marginTop: 4,
  },
  issue: {
    width: 84,
    height: 84,
    borderRadius: 24,
    borderWidth: 3,
    borderColor: "#fff",
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  verified: {
    alignSelf: "flex-start",
    height: 28,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: "#7FD18A",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  card: {
    backgroundColor: colors.canvas,
    borderRadius: 26,
    paddingHorizontal: 14,
    ...shadow.card,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
  },
  rIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: colors.brand50,
    alignItems: "center",
    justifyContent: "center",
  },
  ppe: {
    flex: 1,
    height: 64,
    borderRadius: 20,
    backgroundColor: colors.dangerBg,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  footer: {
    backgroundColor: colors.surface,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  call: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: colors.canvas,
    alignItems: "center",
    justifyContent: "center",
    ...shadow.card,
  },
  cta: {
    flex: 1,
    height: 64,
    borderRadius: 22,
    backgroundColor: colors.forest,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  wait: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 20,
    backgroundColor: colors.warningBg,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  listen: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    height: 68,
    borderRadius: 34,
    backgroundColor: "rgba(255,255,255,0.12)",
    paddingLeft: 6,
    paddingRight: 18,
  },
  play: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  wave: { flexDirection: "row", alignItems: "center", gap: 3 },
  bar: { width: 3, borderRadius: 2, backgroundColor: colors.gold },
});
