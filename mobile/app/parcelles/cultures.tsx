import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, Check, Sprout } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CropsStep } from "@/components/enrolment/crops-step";
import { Alert, Button, T } from "@/components/ui";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { type CropPlan, intentsBody } from "@/lib/crop-intents";
import { loadCropReferentials } from "@/lib/field-data";
import { formColumn } from "@/lib/layout";
import { cachedGet } from "@/lib/offline-cache";
import { submit as submitOp } from "@/lib/outbox";
import type { components } from "@/lib/schema";
import { useSession } from "@/lib/session";
import { colors } from "@/theme";

type Intent = components["schemas"]["CropIntent"];

/**
 * Cultures prévues d'une parcelle déjà enrôlée (lot 16). Ajouts et changements partent même
 * sans réseau ; retirer une culture demande le réseau.
 */
export default function CropIntentsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [crops, setCrops] = useState<{ code: string; name_fr: string }[] | null>(null);
  const [current, setCurrent] = useState<Intent[]>([]);
  const [plans, setPlans] = useState<CropPlan[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!workspace || !id) return;
    void (async () => {
      try {
        const refs = await loadCropReferentials(api, workspace);
        setCrops(refs.crops); // cultures actives seulement (API)
      } catch (e) {
        if (e instanceof SessionExpiredError) return expire();
      }
      try {
        const { data } = await cachedGet<Intent[]>(api, `/api/v1/parcels/${id}/crop-intents/`, { workspace });
        setCurrent(data);
        setPlans(data.map((i) => ({ crop: i.crop.code, season: i.season_type, sowing: i.planned_sowing_date ?? "" })));
      } catch (e) {
        if (e instanceof SessionExpiredError) return expire();
      }
    })();
  }, [workspace, id, expire]);

  if (status !== "signedIn") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  async function save() {
    if (!id || !workspace) return;
    setBusy(true);
    setError(null);
    try {
      const removed = current.filter((i) => !plans.some((p) => p.crop === i.crop.code));
      for (const intent of removed) {
        await api.request(`/api/v1/parcels/${id}/crop-intents/withdraw/`, { method: "POST", workspace, body: { intent: intent.id } });
      }
      const changed = plans.filter((p) => {
        const before = current.find((i) => i.crop.code === p.crop);
        return !before || before.season_type !== p.season || (before.planned_sowing_date ?? "") !== p.sowing;
      });
      let queued = false;
      if (changed.length) {
        const sent = await submitOp(api, {
          workspace,
          entity_type: "parcel_crop_intent",
          params: { parcel: id },
          payload: { crops: intentsBody(changed) },
          label: `Cultures prévues · ${changed.length} culture${changed.length > 1 ? "s" : ""}`,
        });
        queued = sent.kind !== "applied";
      }
      if (queued) setNotice("Gardé sur le téléphone : envoi au retour du réseau.");
      else if (router.canGoBack()) router.back();
      else router.replace({ pathname: "/parcelles/[id]", params: { id } });
    } catch (e) {
      if (e instanceof SessionExpiredError) return expire();
      if (e instanceof NetworkError) setError("Retirer une culture demande le réseau. Réessayez dès que le réseau revient.");
      else setError(e instanceof ApiError ? e.message : "Une erreur est survenue.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Retour" hitSlop={10} style={{ padding: 6 }}>
          <ArrowLeft size={24} color={colors.ink} />
        </Pressable>
        <T style={{ flex: 1, fontSize: 20, fontWeight: "700" }} accessibilityRole="header">
          Cultures prévues
        </T>
        <Sprout size={22} color={colors.forest} />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[formColumn, { padding: 16, gap: 14 }]}>
        {error ? <Alert>{error}</Alert> : null}
        {notice ? <Alert tone="info">{notice}</Alert> : null}
        <T style={{ color: colors.muted, lineHeight: 20 }}>
          Les cultures que le producteur prévoit sur cette parcelle. Le bilan de sol dit si la parcelle leur convient et ce qu&apos;il faut faire avant de semer.
        </T>
        <CropsStep crops={crops} value={plans} onChange={setPlans} />
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <Button label="Enregistrer" icon={<Check size={18} color="#fff" />} loading={busy} onPress={save} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingBottom: 12, backgroundColor: colors.canvas, borderBottomWidth: 1, borderBottomColor: colors.line },
  footer: { backgroundColor: colors.canvas, borderTopWidth: 1, borderTopColor: colors.line, paddingHorizontal: 16, paddingTop: 12, ...(Platform.OS === "web" ? {} : {}) },
});
