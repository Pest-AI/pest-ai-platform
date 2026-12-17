import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { Camera, ChevronRight, Hourglass, ShieldCheck, Sprout } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BandTitle, GreenBand, IconBox, Pill } from "@/components/agent-ui";
import { Alert, T } from "@/components/ui";
import { NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { diagnosticState } from "@/lib/diagnostics";
import { formColumn } from "@/lib/layout";
import { cachedGet } from "@/lib/offline-cache";
import { markSeen } from "@/lib/badges";
import { useOutbox } from "@/lib/outbox";
import type { components } from "@/lib/schema";
import { useSession } from "@/lib/session";
import type { Paginated } from "@/lib/types";
import { colors, radius, shadow } from "@/theme";

type Diag = components["schemas"]["Diagnostic"];

/** Mes diagnostics : où en est chaque demande, ce qu'il faut faire, la réponse. */
export default function DiagnosticsScreen() {
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { ops } = useOutbox();
  const [rows, setRows] = useState<Diag[] | null>(null);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const waiting = ops.filter(
    (o) =>
      o.workspace === workspace &&
      o.entity_type === "diagnostic" &&
      o.status === "pending",
  ).length;

  const load = useCallback(async () => {
    if (!workspace) return;
    try {
      const r = await cachedGet<Paginated<Diag>>(api, "/api/v1/diagnostics/", {
        workspace,
      });
      setRows(r.data.results);
      if (!r.offline) void markSeen(api, "diagnostics");
      setOffline(r.offline);
      setError(null);
    } catch (e) {
      if (e instanceof SessionExpiredError) return expire();
      setError(
        e instanceof NetworkError
          ? "Pas de réseau : vos demandes s'afficheront au retour du réseau."
          : "Chargement impossible.",
      );
    }
  }, [workspace, expire]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (status !== "signedIn") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.surface }}
      contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
        />
      }
    >
      <GreenBand bottom={52}>
        <View style={[formColumn, { width: "100%" }]}>
          <BandTitle title="Diagnostics" onBack={() => (router.canGoBack() ? router.back() : router.replace("/accueil"))} />
        </View>
      </GreenBand>
      <View style={[formColumn, { paddingHorizontal: 20, marginTop: -32, gap: 10 }]}>
        <Pressable
          onPress={() => router.push("/diagnostic/nouveau")}
          accessibilityRole="button"
          style={({ pressed }) => [styles.cta, pressed && { transform: [{ scale: 0.99 }] }]}
        >
          <Camera size={26} color={colors.night} strokeWidth={2} />
          <T style={{ flex: 1, fontSize: 17, fontWeight: "700", color: colors.night }}>Nouveau diagnostic</T>
          <ChevronRight size={22} color={colors.night} />
        </Pressable>
        {waiting ? (
          <Alert tone="info">
            {waiting} demande{waiting > 1 ? "s" : ""} en attente d&apos;envoi : elle{waiting > 1 ? "s" : ""} partira au retour du réseau.
          </Alert>
        ) : null}
        {offline ? <Alert tone="info">Hors ligne : dernière liste enregistrée sur le téléphone.</Alert> : null}
        {error ? <Alert tone="info">{error}</Alert> : null}
        {rows && rows.length === 0 ? (
          <T style={{ color: colors.muted, textAlign: "center", marginTop: 24, fontWeight: "700" }}>
            Aucune demande pour l&apos;instant. Photographiez une plante malade pour commencer.
          </T>
        ) : null}
        {(rows ?? []).map((d) => {
          const state = diagnosticState(d);
          const tone = d.status === "validated" ? "success" : d.provisional ? "success" : state.action ? "warning" : "neutral";
          const label = d.status === "validated" ? "Répondu" : d.provisional ? "Fiable" : state.label;
          return (
            <Pressable
              key={d.id}
              onPress={() => router.push({ pathname: "/diagnostic/[id]", params: { id: d.id } })}
              accessibilityRole="button"
              accessibilityLabel={`${d.parcel.local_name || d.crop || "Diagnostic"} : ${label}`}
              style={({ pressed }) => [styles.row, state.action && styles.rowAction, pressed && { opacity: 0.85 }]}
            >
              <IconBox Icon={d.status === "validated" ? ShieldCheck : d.provisional ? Sprout : Hourglass} tone={tone === "neutral" ? "neutral" : tone} size={52} />
              <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
                <T style={{ fontWeight: "700", fontSize: 16 }} numberOfLines={1}>
                  {d.status === "validated" && d.issue ? d.issue.name_fr : d.provisional ? `${d.provisional.issue} probable` : (d.crop ?? "Culture non précisée")}
                </T>
                <T style={{ color: colors.muted, fontWeight: "700", fontSize: 13 }} numberOfLines={1}>
                  {[d.parcel.local_name || d.parcel.agroid, d.crop, new Date(d.created_at).toLocaleDateString("fr-FR")].filter(Boolean).join(" · ")}
                </T>
              </View>
              <Pill label={label} tone={tone} />
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  cta: {
    height: 64,
    borderRadius: radius.lg,
    backgroundColor: colors.gold,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 18,
    shadowColor: colors.night,
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: radius.lg,
    backgroundColor: colors.canvas,
    ...shadow.card,
  },
  rowAction: { borderColor: colors.gold, borderWidth: 2 },
});
