import { Redirect } from "expo-router";
import { AlertTriangle, Camera, Check, ClipboardCheck, Clock, CloudOff, CloudUpload, FileText, Footprints, Leaf, Link2, Scale, Sprout, UserPlus } from "lucide-react-native";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Alert, Button, T } from "@/components/ui";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { confirmAction } from "@/lib/confirm";
import { useOnline } from "@/lib/network";
import {
  type OutboxOp,
  dependentCount,
  discard,
  flush,
  problemDetail,
  problemLabel,
  replaceWithExisting,
  retryWith,
  useOutbox,
} from "@/lib/outbox";
import { freshness } from "@/lib/parcel-cache";
import { useSession } from "@/lib/session";
import { formColumn } from "@/lib/layout";
import { colors, radius, shadow } from "@/theme";
import { StatusLight } from "@/lib/status-bar";

type Candidate = { id: string; display_name: string; locality: string; phone_hint: string; in_organization: boolean; can_attach: boolean };

const KIND_LABELS: Record<string, string> = {
  producer: "Producteur",
  parcel: "Parcelle",
  parcel_site: "Sol et eau",
  soil_test: "Mesure du sol",
  visit: "Visite",
  attachment: "Photo ou document",
  cultivation_unit: "Unité de culture",
  crop_cycle: "Cycle",
  crop_operation: "Opération",
  harvest: "Récolte",
  diagnostic: "Demande de diagnostic",
  diagnostic_crop: "Réponse sur la culture",
  itinerary_check: "Étape d'itinéraire",
  parcel_commune: "Commune de la parcelle",
  help_request: "Demande d'aide",
  producer_consent: "Accords",
  campaign_enrolment: "Ré-enrôlement",
  parcel_crop_intent: "Culture prévue",
  diagnostic_treated: "Traitement",
  my_observation: "Observation",
  my_photo: "Photo",
  my_harvest: "Récolte",
  my_step: "Étape",
};

/** Titre d'une saisie : son type, sauf si son libellé le dit déjà (« Accords · Binta Ndiaye »). */
function titleOf(op: OutboxOp) {
  const kind = KIND_LABELS[op.entity_type] ?? "Saisie";
  const head = op.label.toLowerCase().startsWith(kind.toLowerCase()) ? op.label : `${kind} · ${op.label}`;
  return op.operation === "update" ? `${head} (modification)` : head;
}

/** Envois : saisies gardées sur le téléphone, envoyées, ou à reprendre. */
export default function SendsScreen() {
  const { status, workspace, expire } = useSession();
  const insets = useSafeAreaInsets();
  const online = useOnline();
  const { ops, syncing } = useOutbox();
  const [message, setMessage] = useState<{ tone: "info" | "danger"; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const mine = ops.filter((o) => o.workspace === workspace);
  const problems = mine.filter((o) => o.status === "rejected" || o.status === "conflict");
  const pending = mine.filter((o) => o.status === "pending");
  const sent = mine.filter((o) => o.status === "applied").reverse().slice(0, 30);

  async function sendNow() {
    setMessage(null);
    const report = await flush(api);
    if (report.expired) return expire();
    if (report.offline) return setMessage({ tone: "info", text: "Toujours pas de réseau : les saisies partiront dès son retour." });
    if (report.error) return setMessage({ tone: "danger", text: report.error });
    const parts = [
      report.applied ? `${report.applied} envoyée${report.applied > 1 ? "s" : ""}` : "",
      report.problems ? `${report.problems} à reprendre` : "",
      report.waiting ? `${report.waiting} en attente` : "",
    ].filter(Boolean);
    setMessage({ tone: "info", text: parts.length ? parts.join(" · ") : "Rien à envoyer." });
  }

  async function run(id: string, action: () => Promise<void>) {
    setBusy(id);
    setMessage(null);
    try {
      await action();
      await sendNow();
    } catch (e) {
      if (e instanceof SessionExpiredError) return expire();
      setMessage({
        tone: "danger",
        text: e instanceof NetworkError ? "Cette action demande le réseau." : e instanceof ApiError ? e.message : "Une erreur est survenue.",
      });
    } finally {
      setBusy(null);
    }
  }

  async function remove(op: OutboxOp) {
    const others = await dependentCount(op.id);
    confirmAction(
      "Retirer cette saisie ?",
      others
        ? `Elle sera effacée du téléphone, avec les ${others} saisie${others > 1 ? "s" : ""} qui en dépendent. Cette action est définitive.`
        : "Elle sera effacée du téléphone. Cette action est définitive.",
      "Retirer",
      () => void discard(op.id),
    );
  }

  const today = new Date().toDateString();
  const sentToday = sent.filter((o) => o.sent_at && new Date(o.sent_at).toDateString() === today);
  const sentBefore = sent.filter((o) => !sentToday.includes(o));
  const waiting = pending.length + problems.length;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.surface }} contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}>
      <View style={[styles.hero, { paddingTop: insets.top + 18 }]}>
        <StatusLight />
        <View style={[formColumn, { width: "100%", paddingHorizontal: 20 }]}>
          <T style={{ fontSize: 28, fontWeight: "600", color: "#fff" }} accessibilityRole="header">
            Envois
          </T>
          <T style={{ fontSize: 15, color: colors.onForestMuted, marginTop: 2 }}>
            {online ? "Tout est gardé sur le téléphone, puis envoyé." : "Hors ligne : tout est gardé sur le téléphone."}
          </T>
        </View>
      </View>
      <View style={[formColumn, { paddingHorizontal: 20, marginTop: -52, gap: 14 }]}>
      <View style={styles.counts}>
        <Count value={pending.length} label="En attente" color={pending.length ? colors.warning : colors.ink} />
        <View style={styles.countLine} />
        <Count value={problems.length} label="À reprendre" color={problems.length ? colors.danger : colors.ink} />
        <View style={styles.countLine} />
        <Count value={sentToday.length} label="Envoyés auj." color={colors.forest} />
      </View>

      {waiting ? (
        <View style={[styles.status, { backgroundColor: colors.goldSoft }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <View style={styles.statusIcon}>
              {online ? <Clock size={26} color={colors.warning} /> : <CloudOff size={26} color={colors.warning} />}
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T style={{ fontSize: 18, fontWeight: "600", color: colors.warning }}>{online ? "À envoyer" : "Pas de réseau"}</T>
              <T style={{ fontSize: 15, color: colors.warning }}>
                {[pending.length ? `${pending.length} en attente` : "", problems.length ? `${problems.length} à reprendre` : ""].filter(Boolean).join(" · ")}
              </T>
            </View>
          </View>
          {pending.length ? (
            <Button
              label={syncing ? "Envoi en cours…" : "Tout envoyer maintenant"}
              icon={<CloudUpload size={20} color="#fff" />}
              onPress={() => void sendNow()}
              loading={syncing}
              disabled={!online}
            />
          ) : null}
          <T style={{ fontSize: 13, color: colors.warning }}>
            {online ? "Une saisie n'est jamais envoyée deux fois." : "Elles partiront toutes seules au retour du réseau."}
          </T>
        </View>
      ) : (
        <View style={[styles.status, { backgroundColor: colors.brand50, flexDirection: "row", alignItems: "center", gap: 14 }]}>
          <View style={[styles.statusIcon, { backgroundColor: colors.success }]}>
            <Check size={26} color="#fff" strokeWidth={2.8} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T style={{ fontSize: 18, fontWeight: "600", color: colors.forest }}>Tout est envoyé</T>
            <T style={{ fontSize: 15, color: colors.muted }}>Rien n&apos;attend sur le téléphone.</T>
          </View>
        </View>
      )}

      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}

      {problems.length || pending.length ? <T style={styles.section}>À envoyer</T> : null}

      {problems.map((op) => (
        <View key={op.id} style={[styles.row, styles.problem, { gap: 12, flexDirection: "column", alignItems: "stretch" }]}>
          <OpLine op={op} />
          {op.status === "conflict" ? (
            <T style={{ color: colors.muted, lineHeight: 20 }}>
              Votre changement n&apos;a pas été appliqué pour ne pas écraser celui du bureau. Les deux versions sont gardées : le
              gérant de la coopérative choisit la bonne dans le Web OS (Conflits de saisie).
            </T>
          ) : op.error_code !== "duplicate_candidates" ? (
            <T style={{ color: colors.muted, lineHeight: 20 }}>{problemDetail(op)}</T>
          ) : null}
          {op.error_code === "duplicate_candidates" ? (
            <DuplicateChoices
              op={op}
              busy={busy === op.id}
              online={online}
              onAttach={(c) =>
                run(op.id, async () => {
                  await api.request("/api/v1/producers/attach/", {
                    method: "POST",
                    workspace,
                    body: {
                      producer_id: c.id,
                      relationship_type: "member",
                      membership_number: String(op.payload.membership_number ?? ""),
                    },
                  });
                  await replaceWithExisting(op.id, c.id);
                })
              }
              onExisting={(c) => run(op.id, () => replaceWithExisting(op.id, c.id))}
              onCreate={() => run(op.id, async () => void (await retryWith(op.id, { confirm_new: true })))}
            />
          ) : null}
          <Button
            label={op.status === "conflict" ? "Compris, retirer du téléphone" : "Retirer cette saisie"}
            variant="secondary"
            onPress={() => void remove(op)}
          />
        </View>
      ))}

      {pending.map((op) => (
        <View key={op.id} style={styles.row}>
          <OpLine op={op} />
        </View>
      ))}

      {sentToday.length ? <T style={styles.section}>Envoyé aujourd&apos;hui</T> : null}
      {sentToday.map((op) => (
        <View key={op.id} style={styles.row}>
          <OpLine op={op} />
        </View>
      ))}

      {sentBefore.length ? <T style={styles.section}>Envoyé ces derniers jours</T> : null}
      {sentBefore.map((op) => (
        <View key={op.id} style={styles.row}>
          <OpLine op={op} />
        </View>
      ))}
      </View>
    </ScrollView>
  );
}

function Count({ value, label, color }: { value: number; label: string; color: string }) {
  return (
    <View style={{ flex: 1, alignItems: "center", gap: 2 }} accessible accessibilityLabel={`${label} : ${value}`}>
      <T style={{ fontSize: 24, fontWeight: "600", color }}>{value}</T>
      <T style={{ fontSize: 13, color: colors.muted }}>{label}</T>
    </View>
  );
}

const KIND_ICONS: Record<string, typeof Check> = {
  producer: UserPlus,
  producer_consent: UserPlus,
  parcel: Footprints,
  visit: ClipboardCheck,
  harvest: Scale,
  my_harvest: Scale,
  attachment: Camera,
  diagnostic: Leaf,
  diagnostic_crop: Leaf,
  crop_cycle: Sprout,
  crop_operation: Sprout,
  itinerary_check: Sprout,
};

const hhmm = (iso?: string) => (iso ? new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "");

function OpLine({ op }: { op: OutboxOp }) {
  const result = (op.result ?? {}) as { agroid?: string; producer_code?: string; code?: string };
  const ref = op.status === "applied" ? result.agroid || result.producer_code || result.code : null;
  const Icon = KIND_ICONS[op.entity_type] ?? FileText;
  const tone =
    op.status === "applied"
      ? { fg: colors.forest, bg: colors.brand50 }
      : op.status === "pending"
        ? { fg: colors.warning, bg: colors.goldSoft }
        : { fg: colors.danger, bg: colors.dangerBg };
  const sub =
    op.status === "applied"
      ? `Envoyé${op.sent_at ? ` à ${hhmm(op.sent_at)}` : ""}`
      : op.status === "pending"
        ? `En attente · saisie ${freshness(op.client_created_at)}`
        : problemLabel(op);
  return (
    <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
      <View style={[styles.kind, { backgroundColor: tone.bg }]}>
        <Icon size={24} color={tone.fg} strokeWidth={2} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <T style={{ fontSize: 16, fontWeight: "600" }} numberOfLines={2}>
          {titleOf(op)}
        </T>
        <T style={{ fontSize: 14, color: op.status === "rejected" || op.status === "conflict" ? colors.danger : colors.muted }} numberOfLines={2}>
          {sub}
        </T>
        {ref ? (
          <T mono style={{ fontSize: 13, color: colors.forest }}>
            {ref}
          </T>
        ) : null}
      </View>
      <View style={[styles.badge, { backgroundColor: op.status === "applied" ? colors.success : tone.bg }]}>
        {op.status === "applied" ? (
          <Check size={16} color="#fff" strokeWidth={3} />
        ) : op.status === "pending" ? (
          <Clock size={16} color={colors.warning} />
        ) : (
          <AlertTriangle size={16} color={colors.danger} />
        )}
      </View>
    </View>
  );
}

function DuplicateChoices({
  op,
  busy,
  online,
  onAttach,
  onExisting,
  onCreate,
}: {
  op: OutboxOp;
  busy: boolean;
  online: boolean;
  onAttach: (c: Candidate) => void;
  onExisting: (c: Candidate) => void;
  onCreate: () => void;
}) {
  const candidates = ((op.result ?? {}) as { candidates?: Candidate[] }).candidates ?? [];
  return (
    <View style={{ gap: 8 }}>
      <T style={{ color: colors.muted, lineHeight: 20 }}>
        Même téléphone, ou même nom dans la même localité. Vérifiez avec lui avant de créer une nouvelle fiche ; les saisies
        qui dépendent de ce producteur attendent votre choix.
      </T>
      {candidates.map((c) => (
        <View key={c.id} style={styles.candidate}>
          <View style={{ flex: 1 }}>
            <T style={{ fontWeight: "700" }}>{c.display_name}</T>
            <T style={{ color: colors.muted, fontSize: 13 }}>
              {[c.locality, c.phone_hint ? `tél. …${c.phone_hint}` : ""].filter(Boolean).join(" · ") || "Localité non renseignée"}
            </T>
          </View>
          {c.in_organization ? (
            <Button label="C'est lui" variant="secondary" onPress={() => onExisting(c)} loading={busy} />
          ) : c.can_attach ? (
            <Button
              label="Rattacher"
              variant="secondary"
              icon={<Link2 size={16} color={colors.forest} />}
              onPress={() => onAttach(c)}
              loading={busy}
              disabled={!online}
            />
          ) : null}
        </View>
      ))}
      <Button label="Ce n'est pas lui : créer une nouvelle fiche" variant="secondary" onPress={onCreate} loading={busy} />
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.forest, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, paddingBottom: 76 },
  counts: { flexDirection: "row", alignItems: "center", backgroundColor: colors.canvas, borderRadius: 26, paddingVertical: 18, shadowColor: "#1B1D1C", shadowOpacity: 0.07, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  countLine: { width: 1, height: 36, backgroundColor: colors.line },
  status: { borderRadius: 24, padding: 16, gap: 14 },
  statusIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center" },
  section: { fontSize: 21, fontWeight: "500", marginTop: 8 },
  row: { backgroundColor: colors.canvas, borderRadius: 22, padding: 14, ...shadow.card },
  problem: { backgroundColor: "#FFF7F4", borderWidth: 1.5, borderColor: "#F6D3C8" },
  kind: { width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  badge: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  candidate: { flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: radius.sm, backgroundColor: colors.subtle },
});
