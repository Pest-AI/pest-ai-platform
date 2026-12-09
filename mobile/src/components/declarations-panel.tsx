import { Check, Wheat, X } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from "react-native";

import { Panel } from "@/components/agent-ui";
import { Alert, T, fontFor } from "@/components/ui";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { ago } from "@/lib/format";
import { quantityLabel } from "@/lib/producer-harvest";
import type { components } from "@/lib/schema";
import { colors, shadow } from "@/theme";

type Declaration = components["schemas"]["Declaration"];

/**
 * Déclarations des producteurs à confirmer (lot 20E) : récoltes et travaux faits sur les champs
 * suivis par la coopérative. L'agent confirme (quantité pesée corrigeable) ou refuse en disant
 * pourquoi ; le producteur le lit dans son app.
 */
export function DeclarationsPanel({ workspace, onCount, onExpired }: { workspace: string; onCount?: (n: number) => void; onExpired: () => void }) {
  const [rows, setRows] = useState<Declaration[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await api.request<Declaration[]>("/api/v1/producer-declarations/", { workspace, query: { status: "pending" } });
      setRows(r);
      onCount?.(r.length);
      setError(null);
    } catch (e) {
      if (e instanceof SessionExpiredError) return onExpired();
      setRows([]);
      setError(e instanceof NetworkError ? "Sans réseau : les déclarations se confirment avec le réseau." : "Liste indisponible.");
    }
  }, [workspace, onCount, onExpired]);

  useEffect(() => {
    void load();
  }, [load]);

  if (rows === null) return <ActivityIndicator color={colors.forest} />;
  return (
    <View style={{ gap: 10 }}>
      {error ? <Alert tone="warning">{error}</Alert> : null}
      {!rows.length && !error ? (
        <Panel>
          <T style={{ color: colors.muted, fontWeight: "700", textAlign: "center" }}>Rien à confirmer.</T>
        </Panel>
      ) : null}
      {rows.map((d) => (
        <DeclarationCard key={d.id} d={d} workspace={workspace} onDone={() => void load()} onExpired={onExpired} />
      ))}
    </View>
  );
}

function DeclarationCard({ d, workspace, onDone, onExpired }: { d: Declaration; workspace: string; onDone: () => void; onExpired: () => void }) {
  const harvest = d.kind === "harvest";
  const [kg, setKg] = useState(harvest && d.quantity_kg != null ? String(Math.round(Number(d.quantity_kg))) : "");
  const [refusing, setRefusing] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"confirm" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function decide(decision: "confirm" | "reject") {
    setBusy(decision);
    setError(null);
    try {
      await api.request(`/api/v1/producer-declarations/${d.id}/decide/`, {
        method: "POST",
        workspace,
        body: decision === "confirm" ? { decision, ...(harvest && kg ? { quantity_kg: kg } : {}) } : { decision, note },
      });
      onDone();
    } catch (e) {
      if (e instanceof SessionExpiredError) return onExpired();
      setError(e instanceof ApiError ? e.message : "Enregistrement impossible.");
    } finally {
      setBusy(null);
    }
  }

  const what = harvest
    ? `Récolte : ${quantityLabel({ quantity_kg: d.quantity_kg ?? 0, original_quantity: d.original_quantity, original_unit: d.original_unit })}`
    : `Fait : ${d.step_title}`;
  const when = harvest ? d.harvest_date : d.done_on;
  return (
    <View style={styles.card}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={styles.icon}>{harvest ? <Wheat size={22} color={colors.forest} /> : <Check size={22} color={colors.forest} strokeWidth={2.6} />}</View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T style={{ fontSize: 16, fontWeight: "700" }} numberOfLines={2}>
            {what}
          </T>
          <T style={{ fontSize: 13, fontWeight: "700", color: colors.muted }} numberOfLines={1}>
            {[d.producer.name, d.crop, d.field].filter(Boolean).join(" · ")}
          </T>
          <T style={{ fontSize: 12, fontWeight: "700", color: colors.muted }}>
            {when ? new Date(when).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : ""} · déclaré il y a {ago(d.created_at)}
          </T>
        </View>
      </View>
      {harvest ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <T style={{ fontWeight: "700", flex: 1 }}>Quantité retenue (kg)</T>
          <TextInput value={kg} onChangeText={(v) => setKg(v.replace(/[^\d]/g, ""))} keyboardType="number-pad" accessibilityLabel="Quantité retenue en kilos" style={[styles.kg, fontFor("700")]} />
        </View>
      ) : null}
      {refusing ? (
        <TextInput value={note} onChangeText={setNote} placeholder="Pourquoi ? (lu par le producteur)" placeholderTextColor="#8A9AA6" multiline maxLength={500} accessibilityLabel="Raison du refus" style={[styles.note, fontFor("400")]} />
      ) : null}
      {error ? <Alert>{error}</Alert> : null}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Pressable
          onPress={() => (refusing ? void decide("reject") : setRefusing(true))}
          disabled={busy !== null || (refusing && !note.trim())}
          accessibilityRole="button"
          style={[styles.btn, { backgroundColor: colors.dangerBg }, refusing && !note.trim() && { opacity: 0.5 }]}
        >
          {busy === "reject" ? <ActivityIndicator color={colors.danger} /> : <X size={18} color={colors.danger} strokeWidth={2.6} />}
          <T style={{ color: colors.danger, fontWeight: "700" }}>{refusing ? "Envoyer le refus" : "Refuser"}</T>
        </Pressable>
        <Pressable onPress={() => void decide("confirm")} disabled={busy !== null} accessibilityRole="button" style={[styles.btn, { backgroundColor: colors.forest }]}>
          {busy === "confirm" ? <ActivityIndicator color="#fff" /> : <Check size={18} color="#fff" strokeWidth={2.6} />}
          <T style={{ color: "#fff", fontWeight: "700" }}>Confirmer</T>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 22, backgroundColor: colors.canvas, padding: 14, gap: 12, ...shadow.card },
  icon: { width: 46, height: 46, borderRadius: 16, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  kg: { width: 110, height: 48, borderRadius: 14, borderWidth: 1, borderColor: colors.line, textAlign: "center", fontSize: 18, color: colors.ink },
  note: { minHeight: 70, borderRadius: 14, borderWidth: 1, borderColor: colors.line, padding: 12, fontSize: 15, color: colors.ink, textAlignVertical: "top" },
  btn: { flex: 1, height: 52, borderRadius: 18, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
});
