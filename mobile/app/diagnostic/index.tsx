import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { ArrowLeft, ChevronRight, Plus } from "lucide-react-native";
import { useCallback, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Alert, Button, StatusPill, T } from "@/components/ui";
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
import { colors, radius } from "@/theme";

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
      contentContainerStyle={[
        formColumn,
        {
          padding: 16,
          paddingTop: insets.top + 12,
          gap: 14,
          paddingBottom: 120,
        },
      ]}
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
      <View style={styles.bar}>
        <Pressable
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/accueil")
          }
          accessibilityRole="button"
          accessibilityLabel="Retour"
          hitSlop={10}
          style={styles.back}
        >
          <ArrowLeft size={22} color={colors.ink} />
        </Pressable>
        <T style={{ fontSize: 22, fontWeight: "700", flex: 1 }}>
          Mes diagnostics
        </T>
      </View>
      <Button
        label="Nouveau diagnostic"
        icon={<Plus size={18} color="#fff" />}
        onPress={() => router.push("/diagnostic/nouveau")}
      />
      {waiting ? (
        <Alert tone="info">
          {waiting} demande{waiting > 1 ? "s" : ""} en attente d&apos;envoi :
          elle{waiting > 1 ? "s" : ""} partira au retour du réseau.
        </Alert>
      ) : null}
      {offline ? (
        <Alert tone="info">
          Hors ligne : dernière liste enregistrée sur le téléphone.
        </Alert>
      ) : null}
      {error ? <Alert tone="info">{error}</Alert> : null}
      {rows && rows.length === 0 ? (
        <T style={{ color: colors.muted, textAlign: "center", marginTop: 24 }}>
          Aucune demande pour l&apos;instant. Photographiez une plante malade
          pour commencer.
        </T>
      ) : null}
      {(rows ?? []).map((d) => {
        const state = diagnosticState(d);
        return (
          <Pressable
            key={d.id}
            onPress={() =>
              router.push({
                pathname: "/diagnostic/[id]",
                params: { id: d.id },
              })
            }
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.row,
              state.action && styles.rowAction,
              pressed && { opacity: 0.85 },
            ]}
          >
            <View style={{ flex: 1, gap: 4 }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  flexWrap: "wrap",
                }}
              >
                <T style={{ fontWeight: "700", fontSize: 16 }}>
                  {d.status === "validated" && d.issue
                    ? d.issue.name_fr
                    : (d.crop ?? "Culture non précisée")}
                </T>
                <StatusPill tone={state.tone} label={state.label} />
              </View>
              <T style={{ color: colors.muted }} numberOfLines={1}>
                <T mono style={{ color: colors.muted }}>
                  {d.parcel.agroid ?? "—"}
                </T>{" "}
                · {new Date(d.created_at).toLocaleDateString("fr-FR")}
                {d.plant_part_label ? ` · ${d.plant_part_label}` : ""}
              </T>
              {d.waiting_label ? (
                <T style={{ fontSize: 13 }}>{d.waiting_label}</T>
              ) : null}
            </View>
            <ChevronRight size={20} color={colors.muted} />
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", gap: 10 },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.canvas,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: radius.lg,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.line,
  },
  rowAction: { borderColor: colors.gold, borderWidth: 2 },
});
