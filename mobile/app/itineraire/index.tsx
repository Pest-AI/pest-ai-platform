import {
  Redirect,
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import {
  ArrowLeft,
  ChevronRight,
  KeyRound,
  Route,
  ScanLine,
} from "lucide-react-native";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Alert, Button, Card, Input, StatusPill, T } from "@/components/ui";
import { SessionExpiredError } from "@/lib/api";
import {
  type LocalCheck,
  type Pack,
  type PackCycle,
  cyclesOfAgroid,
  cyclesOfParcel,
  shortDate,
  stateLabel,
  todayIso,
  todo,
} from "@/lib/itinerary";
import { loadPack, localChecks } from "@/lib/itinerary-data";
import { formColumn } from "@/lib/layout";
import { agroidFromText } from "@/lib/qr";
import { useSession } from "@/lib/session";
import { colors, radius } from "@/theme";

/**
 * Itinéraires (lot 3) : l'agent scanne ou saisit l'AgroID, choisit le cycle, coche les étapes.
 * Tout fonctionne sans réseau avec le paquet téléchargé à la dernière connexion.
 */
export default function ItinerariesScreen() {
  const { parcelle, agroid } = useLocalSearchParams<{
    parcelle?: string;
    agroid?: string;
  }>();
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [pack, setPack] = useState<Pack | null>(null);
  const [local, setLocal] = useState<LocalCheck[]>([]);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [typed, setTyped] = useState("");
  const [typedError, setTypedError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!workspace) return;
      let alive = true;
      void (async () => {
        try {
          const r = await loadPack(workspace);
          const mine = await localChecks(workspace, r.pack);
          if (!alive) return;
          setPack(r.pack);
          setOffline(r.offline);
          setLocal(mine);
        } catch (e) {
          if (e instanceof SessionExpiredError) expire();
        } finally {
          if (alive) setLoading(false);
        }
      })();
      return () => {
        alive = false;
      };
    }, [workspace, expire]),
  );

  if (status !== "signedIn") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const today = todayIso();
  const filter: PackCycle[] | null = pack
    ? parcelle
      ? cyclesOfParcel(pack, parcelle)
      : agroid
        ? cyclesOfAgroid(pack, agroid)
        : null
    : null;
  if (filter && filter.length === 1 && filter[0]) {
    return (
      <Redirect
        href={{
          pathname: "/itineraire/[cycle]",
          params: { cycle: filter[0].id },
        }}
      />
    );
  }
  const items = pack ? todo(pack, local, today) : [];

  function openTyped() {
    const code = agroidFromText(typed.trim()) ?? typed.trim().toUpperCase();
    if (!pack) return;
    const found = cyclesOfAgroid(pack, code);
    if (found.length === 0) {
      setTypedError(`Aucun cycle en cours sur ${code}.`);
      return;
    }
    setTypedError(null);
    router.setParams({ agroid: code, parcelle: undefined });
  }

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
            filter
              ? router.setParams({ parcelle: undefined, agroid: undefined })
              : router.canGoBack()
                ? router.back()
                : router.replace("/accueil")
          }
          accessibilityRole="button"
          accessibilityLabel="Retour"
          hitSlop={10}
          style={styles.back}
        >
          <ArrowLeft size={22} color={colors.ink} />
        </Pressable>
        <T
          style={{ fontSize: 20, fontWeight: "700", flex: 1 }}
          accessibilityRole="header"
        >
          Itinéraires
        </T>
      </View>

      {loading ? <ActivityIndicator color={colors.forest} /> : null}
      {!loading && !pack ? (
        <Alert tone="warning">
          Les itinéraires ne sont pas encore sur ce téléphone. Ouvrez cette page
          une fois avec du réseau pour les télécharger : ensuite, tout
          fonctionne sans réseau.
        </Alert>
      ) : null}
      {pack && offline ? (
        <T style={{ color: colors.muted, fontSize: 13 }}>
          Sans réseau · copie du{" "}
          {new Date(pack.generated_at).toLocaleString("fr-FR")}
        </T>
      ) : null}

      {filter ? (
        <Card style={styles.card}>
          <T style={{ fontWeight: "700", fontSize: 16 }}>
            {filter.length
              ? "Quel cycle ?"
              : "Aucun cycle en cours sur cette parcelle"}
          </T>
          {filter.length === 0 ? (
            <T style={{ color: colors.muted, lineHeight: 20 }}>
              Démarrez un cycle depuis la fiche de la parcelle pour suivre son
              itinéraire.
            </T>
          ) : null}
          {filter.map((c) => (
            <CycleRow
              key={c.id}
              cycle={c}
              onPress={() =>
                router.push({
                  pathname: "/itineraire/[cycle]",
                  params: { cycle: c.id },
                })
              }
            />
          ))}
        </Card>
      ) : (
        <>
          <Card style={styles.card}>
            <T style={{ fontWeight: "700", fontSize: 16 }}>Quelle parcelle ?</T>
            <Button
              label="Scanner l'AgroID"
              icon={<ScanLine size={20} color="#fff" />}
              onPress={() =>
                router.push({
                  pathname: "/scanner",
                  params: { pour: "itineraire" },
                })
              }
            />
            <View
              style={{ flexDirection: "row", gap: 8, alignItems: "center" }}
            >
              <View style={{ flex: 1 }}>
                <Input
                  value={typed}
                  onChangeText={(v) => {
                    setTyped(v);
                    setTypedError(null);
                  }}
                  placeholder="ou saisir : PAI-SN-…"
                  autoCapitalize="characters"
                  accessibilityLabel="AgroID"
                  onSubmitEditing={openTyped}
                />
              </View>
              <Button
                label="Ouvrir"
                variant="secondary"
                disabled={!typed.trim() || !pack}
                onPress={openTyped}
              />
            </View>
            {typedError ? (
              <T style={{ color: colors.danger }}>{typedError}</T>
            ) : null}
          </Card>

          {pack ? (
            <View style={{ gap: 10 }}>
              <T style={styles.section}>À faire</T>
              {items.length === 0 ? (
                <Card
                  style={[
                    styles.card,
                    { flexDirection: "row", gap: 10, alignItems: "center" },
                  ]}
                >
                  <Route size={20} color={colors.success} />
                  <T style={{ flex: 1, lineHeight: 20 }}>
                    {pack.cycles.length
                      ? "Rien en retard ni à faire en ce moment."
                      : "Aucun cycle en cours avec un itinéraire dans votre espace."}
                  </T>
                </Card>
              ) : (
                items.map((it) => (
                  <Pressable
                    key={it.cycle.id}
                    onPress={() =>
                      router.push({
                        pathname: "/itineraire/[cycle]",
                        params: { cycle: it.cycle.id },
                      })
                    }
                    accessibilityRole="button"
                    style={styles.row}
                  >
                    <View style={{ flex: 1, gap: 3 }}>
                      <T mono style={{ fontSize: 13, color: colors.muted }}>
                        {it.cycle.parcel.agroid}
                      </T>
                      <T style={{ fontWeight: "700" }}>
                        {it.cycle.crop}
                        {it.cycle.operator ? ` · ${it.cycle.operator}` : ""}
                      </T>
                      {it.delays.map((d) => (
                        <T
                          key={d}
                          style={{
                            color: colors.danger,
                            fontSize: 13.5,
                            fontWeight: "700",
                          }}
                        >
                          {d}
                        </T>
                      ))}
                      {it.next ? (
                        <T
                          style={{
                            color:
                              it.next.state === "late"
                                ? colors.danger
                                : colors.warning,
                            fontSize: 13.5,
                          }}
                        >
                          {it.next.is_key ? "Étape clé · " : ""}
                          {it.next.title} · {stateLabel(it.next).toLowerCase()}
                          {it.next.due ? ` (${shortDate(it.next.due)})` : ""}
                        </T>
                      ) : null}
                    </View>
                    {it.late ? (
                      <StatusPill
                        tone="warning"
                        label={`${it.late} en retard`}
                      />
                    ) : null}
                    <ChevronRight size={18} color={colors.muted} />
                  </Pressable>
                ))
              )}
            </View>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

function CycleRow({
  cycle,
  onPress,
}: {
  cycle: PackCycle;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.row}>
      <View style={{ flex: 1, gap: 2 }}>
        <T style={{ fontWeight: "700" }}>
          {cycle.crop}
          {cycle.unit ? ` · unité ${cycle.unit}` : ""}
        </T>
        <T style={{ color: colors.muted, fontSize: 13.5 }}>
          {[cycle.parcel.local_name, cycle.operator]
            .filter(Boolean)
            .join(" · ") || cycle.parcel.agroid}
        </T>
        {!cycle.itinerary ? (
          <T style={{ color: colors.warning, fontSize: 13 }}>
            <KeyRound size={12} color={colors.warning} /> Pas encore
            d&apos;itinéraire pour cette culture
          </T>
        ) : null}
      </View>
      <ChevronRight size={18} color={colors.muted} />
    </Pressable>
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
  card: { padding: 16, gap: 12 },
  section: { fontSize: 15, fontWeight: "700", color: colors.muted },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    backgroundColor: colors.canvas,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
  },
});
