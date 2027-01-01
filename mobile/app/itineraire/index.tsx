import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { ChevronRight, KeyRound, ScanLine, Search, Sprout } from "lucide-react-native";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BandStat, BandTitle, GreenBand, Pill } from "@/components/agent-ui";
import { IconField } from "@/components/enrolment/kit";
import { CropArt, type CropArtKind } from "@/components/home-art";
import { CardHead, EmptyLine, SheetButton, SheetCard } from "@/components/sheet-ui";
import { Alert, T } from "@/components/ui";
import { SessionExpiredError } from "@/lib/api";
import {
  type Bucket,
  BUCKETS,
  cyclesOfAgroid,
  cyclesOfParcel,
  type LocalCheck,
  type Pack,
  type PackCycle,
  type Planned,
  schedule,
  shortDate,
  stateLabel,
  todayIso,
} from "@/lib/itinerary";
import { loadPack, localChecks } from "@/lib/itinerary-data";
import { formColumn } from "@/lib/layout";
import { agroidFromText } from "@/lib/qr";
import { useSession } from "@/lib/session";
import { colors } from "@/theme";

const CROP_ART = new Set<string>(["rice", "onion", "tomato", "maize", "chili", "cabbage", "potato", "okra", "sweet_potato"]);

function CropIcon({ code, size = 34 }: { code: string; size?: number }) {
  return CROP_ART.has(code) ? <CropArt kind={code as CropArtKind} size={size} /> : <Sprout size={size * 0.7} color={colors.forest} />;
}

/**
 * Itinéraires (2027) : le programme de l'agent. Pour chaque cycle de la campagne en cours,
 * l'étape à faire, rangée par date (en retard, cette semaine, semaine prochaine…). Scanner ou
 * saisir l'AgroID ouvre un cycle. Tout fonctionne sans réseau avec le paquet téléchargé.
 */
export default function ItinerariesScreen() {
  const { parcelle, agroid } = useLocalSearchParams<{ parcelle?: string; agroid?: string }>();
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

  const filter: PackCycle[] | null = pack ? (parcelle ? cyclesOfParcel(pack, parcelle) : agroid ? cyclesOfAgroid(pack, agroid) : null) : null;
  if (filter && filter.length === 1 && filter[0]) {
    return <Redirect href={{ pathname: "/itineraire/[cycle]", params: { cycle: filter[0].id } }} />;
  }

  const plan = pack ? schedule(pack, local, todayIso()) : [];
  const count = (b: Bucket) => plan.filter((p) => p.bucket === b).length;
  const campaigns = pack ? [...new Set(pack.cycles.map((c) => c.campaign).filter(Boolean))] : [];
  const without = pack ? pack.cycles.filter((c) => !c.itinerary) : [];
  const open = (id: string) => router.push({ pathname: "/itineraire/[cycle]", params: { cycle: id } });

  function openTyped() {
    const code = agroidFromText(typed.trim()) ?? typed.trim().toUpperCase();
    if (!pack) return;
    if (cyclesOfAgroid(pack, code).length === 0) return setTypedError(`Aucun cycle en cours sur ${code}.`);
    setTypedError(null);
    router.setParams({ agroid: code, parcelle: undefined });
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.surface }} contentContainerStyle={{ paddingBottom: insets.bottom + 120 }} keyboardShouldPersistTaps="handled">
      <GreenBand bottom={22}>
        <View style={[formColumn, { width: "100%" }]}>
          <BandTitle
            title={filter ? "Quel cycle ?" : "Itinéraires"}
            subtitle={filter ? (agroid ?? "Cycles de la parcelle") : campaigns.length ? `Programme · ${campaigns.join(", ")}` : "Votre programme de la campagne"}
            onBack={() => (filter ? router.setParams({ parcelle: undefined, agroid: undefined }) : router.canGoBack() ? router.back() : router.replace("/accueil"))}
          />
          {!filter && pack ? (
            <View style={{ flexDirection: "row", gap: 10, marginTop: 16 }}>
              <BandStat value={String(count("late"))} label="En retard" alert={count("late") > 0} />
              <BandStat value={String(count("week"))} label="Cette semaine" />
              <BandStat value={String(pack.cycles.length)} label="Cycles suivis" />
            </View>
          ) : null}
        </View>
      </GreenBand>

      <View style={[formColumn, { paddingHorizontal: 20, paddingTop: 16, gap: 14 }]}>
        {loading ? <ActivityIndicator color={colors.forest} /> : null}
        {!loading && !pack ? (
          <Alert tone="warning">Les itinéraires ne sont pas encore sur ce téléphone. Ouvrez cette page une fois avec du réseau pour les télécharger : ensuite, tout fonctionne sans réseau.</Alert>
        ) : null}
        {pack && offline ? <T style={{ color: colors.muted, fontSize: 13 }}>Sans réseau · copie du {new Date(pack.generated_at).toLocaleString("fr-FR")}</T> : null}

        {filter ? (
          <SheetCard>
            <CardHead art="route" title={filter.length ? "Choisissez le cycle" : "Aucun cycle en cours"} hint={filter.length ? null : "Démarrez un cycle depuis la fiche de la parcelle pour suivre son itinéraire."} />
            {filter.map((c, i) => (
              <CycleRow key={c.id} cycle={c} first={i === 0} onPress={() => open(c.id)} />
            ))}
          </SheetCard>
        ) : (
          <>
            {pack ? (
              plan.length === 0 ? (
                <SheetCard>
                  <CardHead art="route" title="Rien à programmer" hint={pack.cycles.length ? "Aucune étape à faire pour l'instant." : "Aucun cycle en cours avec un itinéraire dans votre espace."} />
                </SheetCard>
              ) : (
                BUCKETS.filter(([b]) => count(b) > 0).map(([b, label]) => (
                  <SheetCard key={b}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <View style={[styles.dot, { backgroundColor: b === "late" ? colors.danger : b === "week" ? colors.gold : colors.lineStrong }]} />
                      <T style={{ fontSize: 17, fontWeight: "600", flex: 1 }} accessibilityRole="header">
                        {label}
                      </T>
                      <T style={{ color: colors.muted }}>{count(b)}</T>
                    </View>
                    {plan
                      .filter((p) => p.bucket === b)
                      .map((p, i) => (
                        <PlanRow key={p.cycle.id} item={p} first={i === 0} onPress={() => open(p.cycle.id)} />
                      ))}
                  </SheetCard>
                ))
              )
            ) : null}

            <SheetCard>
              <CardHead art="place" title="Ouvrir une parcelle" hint="Scannez ou saisissez son AgroID" />
              <SheetButton label="Scanner l'AgroID" tone="primary" icon={<ScanLine size={20} color="#fff" />} onPress={() => router.push({ pathname: "/scanner", params: { pour: "itineraire" } })} />
              <IconField
                Icon={Search}
                label="AgroID"
                placeholder="PAI-SN-…"
                value={typed}
                onChangeText={(v) => {
                  setTyped(v);
                  setTypedError(null);
                }}
                autoCapitalize="characters"
                onSubmitEditing={openTyped}
                returnKeyType="go"
              />
              {typed.trim() ? <SheetButton label="Ouvrir" onPress={openTyped} disabled={!pack} /> : null}
              {typedError ? <T style={{ color: colors.danger }}>{typedError}</T> : null}
            </SheetCard>

            {without.length ? (
              <SheetCard>
                <CardHead art="notes" title="Sans itinéraire" hint="L'équipe agronomique PEST AI les prépare" />
                {without.map((c, i) => (
                  <CycleRow key={c.id} cycle={c} first={i === 0} onPress={() => open(c.id)} />
                ))}
              </SheetCard>
            ) : null}
            {!pack && !loading ? <EmptyLine>Reconnectez-vous au réseau pour télécharger le programme.</EmptyLine> : null}
          </>
        )}
      </View>
    </ScrollView>
  );
}

function PlanRow({ item, first, onPress }: { item: Planned; first: boolean; onPress: () => void }) {
  const { cycle, step } = item;
  const late = step.state === "late";
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${step.title}, ${cycle.crop}, ${cycle.parcel.local_name || cycle.parcel.agroid}, ${stateLabel(step)}`}
      style={({ pressed }) => [styles.row, !first && styles.rowLine, pressed && { opacity: 0.8 }]}
    >
      <View style={styles.art}>
        <CropIcon code={cycle.crop_code} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <T style={{ fontWeight: "600", fontSize: 15.5 }} numberOfLines={2}>
          {step.title}
          {step.is_key ? "  " : ""}
          {step.is_key ? <KeyRound size={13} color={colors.warning} /> : null}
        </T>
        <T style={{ color: colors.muted, fontSize: 13 }} numberOfLines={1}>
          Étape {item.index + 1}/{item.total} · {[cycle.crop, cycle.parcel.local_name || cycle.parcel.agroid, cycle.operator].filter(Boolean).join(" · ")}
        </T>
      </View>
      <Pill label={late ? stateLabel(step).replace("En retard de ", "+") : step.due ? shortDate(step.due).slice(0, 5) : "—"} tone={late ? "danger" : step.state === "now" ? "warning" : "neutral"} />
    </Pressable>
  );
}

function CycleRow({ cycle, first, onPress }: { cycle: PackCycle; first: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.row, !first && styles.rowLine, pressed && { opacity: 0.8 }]}>
      <View style={styles.art}>
        <CropIcon code={cycle.crop_code} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <T style={{ fontWeight: "600" }}>
          {cycle.crop}
          {cycle.unit ? ` · unité ${cycle.unit}` : ""}
        </T>
        <T style={{ color: colors.muted, fontSize: 13 }} numberOfLines={1}>
          {[cycle.parcel.local_name, cycle.operator].filter(Boolean).join(" · ") || cycle.parcel.agroid}
        </T>
      </View>
      <ChevronRight size={18} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dot: { width: 10, height: 10, borderRadius: 5 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.line },
  art: { width: 46, height: 46, borderRadius: 14, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
});
