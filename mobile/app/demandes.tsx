import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { ArrowLeft, MessageCircle, Phone } from "lucide-react-native";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HelpVoice } from "@/components/help-voice";
import { Alert, Button, Card, Input, T } from "@/components/ui";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { markSeen } from "@/lib/badges";
import { api } from "@/lib/client";
import { formColumn } from "@/lib/layout";
import { setHelpCount } from "@/components/bottom-nav";
import { cachedGet } from "@/lib/offline-cache";
import { type HelpRequest, telLink, whatsappLink } from "@/lib/producer";
import { useSession } from "@/lib/session";
import { colors } from "@/theme";

const when = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

/** Demandes d'aide des producteurs de la coopérative (lot 7), pour l'agent terrain. */
export default function HelpRequestsScreen() {
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [rows, setRows] = useState<HelpRequest[] | null>(null);
  const [offline, setOffline] = useState(false);
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!workspace) return;
    try {
      const r = await cachedGet<HelpRequest[]>(api, "/api/v1/help-requests/", {
        workspace,
        query: { status: "open" },
      });
      setRows(r.data);
      setHelpCount(r.data.length);
      setOffline(r.offline);
      if (!r.offline) void markSeen(api, "demandes");
    } catch (e) {
      if (e instanceof SessionExpiredError) expire();
      else setRows([]);
    }
  }, [workspace, expire]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const handle = async (id: string) => {
    setBusy(id);
    setError(null);
    try {
      await api.request(`/api/v1/help-requests/${id}/handle/`, {
        method: "POST",
        body: { reply: (replies[id] ?? "").trim().slice(0, 2000) },
        workspace,
      });
      await load();
    } catch (e) {
      if (e instanceof SessionExpiredError) expire();
      else if (e instanceof NetworkError)
        setError(
          "Sans réseau : marquez la demande traitée au retour de la connexion.",
        );
      else setError(e instanceof ApiError ? e.message : "Action impossible.");
    } finally {
      setBusy(null);
    }
  };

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
      keyboardShouldPersistTaps="handled"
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
        <T
          style={{ flex: 1, fontSize: 20, fontWeight: "700" }}
          accessibilityRole="header"
        >
          Demandes d&apos;aide
        </T>
      </View>
      {offline ? (
        <Alert tone="warning">
          Sans réseau : dernière liste gardée sur le téléphone.
        </Alert>
      ) : null}
      {error ? <Alert>{error}</Alert> : null}
      {rows === null ? <ActivityIndicator color={colors.forest} /> : null}
      {rows && !rows.length ? (
        <Card style={styles.card}>
          <T style={{ color: colors.muted }}>Aucune demande en attente.</T>
        </Card>
      ) : null}
      {(rows ?? []).map((r) => (
        <Card
          key={r.id}
          style={[
            styles.card,
            r.topic === "plant" && {
              borderWidth: 1.5,
              borderColor: colors.danger,
            },
          ]}
        >
          <T style={{ fontWeight: "700", fontSize: 16 }}>{r.producer.name}</T>
          <T style={{ color: colors.muted, fontSize: 13 }}>
            {r.topic_label} · {when(r.created_at)}
            {r.parcel ? ` · ${r.parcel.local_name || r.parcel.agroid}` : ""}
          </T>
          {r.message ? <T style={{ fontSize: 15 }}>« {r.message} »</T> : null}
          {r.has_audio && workspace ? (
            <HelpVoice req={r} workspace={workspace} onExpired={expire} />
          ) : null}
          {r.producer.phone ? (
            <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
              <Button
                label="Appeler"
                icon={<Phone size={18} color="#fff" />}
                onPress={() => void Linking.openURL(telLink(r.producer.phone))}
              />
              <Button
                variant="secondary"
                label="WhatsApp"
                icon={<MessageCircle size={18} color={colors.forest} />}
                onPress={() =>
                  void Linking.openURL(whatsappLink(r.producer.phone))
                }
              />
            </View>
          ) : null}
          <Input
            accessibilityLabel={`Réponse à ${r.producer.name}`}
            placeholder="Réponse lue par le producteur (facultatif)"
            value={replies[r.id] ?? ""}
            onChangeText={(v) => setReplies((x) => ({ ...x, [r.id]: v }))}
            maxLength={2000}
          />
          <Button
            variant="secondary"
            label="Marquer traitée"
            loading={busy === r.id}
            onPress={() => void handle(r.id)}
          />
        </Card>
      ))}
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
  card: { padding: 16, gap: 10 },
});
