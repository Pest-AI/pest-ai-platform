import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, CalendarClock, Check, Ruler, Scale, TriangleAlert } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator } from "react-native";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Chips } from "@/components/chips";
import { DateField } from "@/components/date-field";
import { Alert, Button, Card, Input, T } from "@/components/ui";
import { PLANTING_METHODS, SEED_SOURCES, formatKg, shortDate, todayIso } from "@/lib/agriculture";
import { type CyclePreview, UNKNOWN_VARIETY, cyclePayload, formatHa } from "@/lib/cycle-preview";
import { isLocalRef } from "@/lib/outbox";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { type FieldParcel, loadCropReferentials, loadFieldParcel } from "@/lib/field-data";
import { submit as submitOp } from "@/lib/outbox";
import type { components } from "@/lib/schema";
import { useSession } from "@/lib/session";
import { formColumn } from "@/lib/layout";
import { colors } from "@/theme";

type S = components["schemas"];

/** Démarrer un cycle de culture sur une parcelle (J19), depuis la fiche, au champ. */
export default function NewCycleScreen() {
  const { parcelle } = useLocalSearchParams<{ parcelle: string }>();
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [parcel, setParcel] = useState<FieldParcel | null>(null);
  const [crops, setCrops] = useState<S["Crop"][]>([]);
  const [campaigns, setCampaigns] = useState<S["Campaign"][]>([]);
  const [crop, setCrop] = useState("");
  const [variety, setVariety] = useState("");
  const [unit, setUnit] = useState("");
  const [campaign, setCampaign] = useState("");
  const [sown, setSown] = useState<"yes" | "no" | "">("");
  const [date, setDate] = useState("");
  const [area, setArea] = useState("");
  const [seed, setSeed] = useState("");
  const [planting, setPlanting] = useState("");
  const [previous, setPrevious] = useState("");
  const [shared, setShared] = useState<"yes" | "no">("no");
  const [preview, setPreview] = useState<CyclePreview | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!workspace || !parcelle) return;
    Promise.all([loadFieldParcel(api, workspace, parcelle), loadCropReferentials(api, workspace)])
      .then(([p, refs]) => {
        setParcel(p);
        setCrops(refs.crops);
        setCampaigns(refs.campaigns);
        const active = refs.campaigns.find((x) => x.status === "active");
        if (active) setCampaign(active.id);
      })
      .catch((e) => (e instanceof SessionExpiredError ? expire() : setError(e instanceof NetworkError ? "Pas de réseau, et les listes (cultures, campagnes) ne sont pas encore sur le téléphone : ouvrez une fois cet écran avec du réseau." : "Chargement impossible.")));
  }, [workspace, parcelle, expire]);

  const varieties = useMemo(() => crops.find((c) => c.code === crop)?.varieties ?? [], [crops, crop]);
  // Lot 22 : seules les spéculations de la campagne choisie (toutes si la campagne n'en a pas).
  const planned = campaigns.find((c) => c.id === campaign)?.crops ?? [];
  const offered = planned.length ? crops.filter((c) => planned.includes(c.code)) : crops;
  const chooseCampaign = (next: string) => {
    setCampaign(next);
    const allowed = campaigns.find((c) => c.id === next)?.crops ?? [];
    if (crop && allowed.length && !allowed.includes(crop)) {
      setCrop("");
      setVariety("");
    }
  };
  const units = (parcel?.units ?? []).filter((u) => u.status === "active");

  // ADR-0012 : un seul corps pour l'envoi et pour les prévisions (date de récolte, surface, rendement).
  const payload = cyclePayload({
    parcel: parcel?.id ?? parcelle ?? "",
    crop,
    variety,
    hasVarieties: varieties.length > 0,
    unit,
    campaign,
    sown,
    date,
    area,
    seed,
    planting,
    previous,
    intercropped: shared === "yes",
  });
  const previewKey = JSON.stringify(payload);
  useEffect(() => {
    // Prévisions avec le réseau seulement, et pour une parcelle déjà envoyée.
    if (!workspace || !crop || !parcel || parcel.pending || isLocalRef(parcel.id)) {
      setPreview(null);
      return;
    }
    let alive = true;
    const timer = setTimeout(() => {
      setPreviewing(true);
      api
        .request<CyclePreview>("/api/v1/crop-cycles/preview/", { method: "POST", workspace, body: JSON.parse(previewKey) })
        .then((r) => alive && setPreview(r))
        .catch(() => alive && setPreview(null))
        .finally(() => alive && setPreviewing(false));
    }, 600);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [workspace, crop, parcel, previewKey]);
  const exceeds = preview?.area.exceeds ?? false;
  const needsVariety = varieties.length > 0 && !variety;

  if (status !== "signedIn") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      const cropName = crops.find((c) => c.code === crop)?.name_fr ?? crop;
      const sent = await submitOp(api, {
        workspace: workspace as string,
        entity_type: "crop_cycle",
        params: {},
        label: [cropName, parcel?.agroid || parcel?.local_name || "parcelle en attente d'envoi"].join(" · "),
        payload,
      });
      router.replace({
        pathname: "/cycles/[id]",
        params: sent.kind === "applied" ? { id: sent.id, nouveau: "1" } : { id: `@op:${sent.op.id}`, nouveau: "local" },
      });
    } catch (e) {
      if (e instanceof SessionExpiredError) return expire();
      if (e instanceof NetworkError) setError("Pas de réseau : réessayez dès que le réseau revient (vos choix restent à l'écran).");
      else if (e instanceof ApiError && e.status === 403) setError("Votre rôle ne permet pas de démarrer un cycle.");
      else setError(e instanceof ApiError ? e.message : "Une erreur est survenue.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" style={{ backgroundColor: colors.surface }} contentContainerStyle={[formColumn, { paddingTop: insets.top + 8, paddingHorizontal: 18, paddingBottom: insets.bottom + 28, gap: 14 }]}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Retour" hitSlop={10} style={{ padding: 4 }}>
            <ArrowLeft size={24} color={colors.ink} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <T style={{ fontSize: 22, fontWeight: "700" }} accessibilityRole="header">
              Nouveau cycle de culture
            </T>
            {parcel ? (
              <T mono style={{ color: parcel.pending ? colors.warning : colors.muted }}>
                {parcel.agroid ?? "En attente d'envoi"} · {parcel.local_name || "Parcelle"}
              </T>
            ) : null}
          </View>
        </View>
        {error ? <Alert>{error}</Alert> : null}

        <Card style={{ gap: 12 }}>
          <View style={{ gap: 6 }}>
            <T style={styles.label}>Campagne</T>
            {campaigns.length ? (
              <Chips label="Campagne" options={campaigns.map((c) => [c.id, c.name] as const)} value={campaign} onChange={chooseCampaign} clearable />
            ) : (
              <T style={{ color: colors.muted, fontSize: 13 }}>Aucune campagne ouverte : le cycle sera enregistré hors campagne.</T>
            )}
          </View>
          <View style={{ gap: 6 }}>
            <T style={styles.label}>Culture</T>
            <Chips label="Culture" options={offered.map((c) => [c.code, c.name_fr] as const)} value={crop} onChange={(v) => { setCrop(v); setVariety(""); }} />
          </View>
          {varieties.length ? (
            <View style={{ gap: 6 }}>
              <T style={styles.label}>Variété</T>
              <Chips
                label="Variété"
                options={[...varieties.map((v) => [v.id, v.name] as const), [UNKNOWN_VARIETY, "Locale / inconnue"] as const]}
                value={variety}
                onChange={setVariety}
              />
              <T style={{ color: colors.muted, fontSize: 13 }}>Elle sert à prévoir la date de récolte et le rendement.</T>
            </View>
          ) : null}
          {units.length ? (
            <View style={{ gap: 6 }}>
              <T style={styles.label}>Unité de culture (facultatif)</T>
              <Chips label="Unité de culture" options={units.map((u) => [u.id, u.pending ? `${u.name || "Unité"} (en attente)` : u.name ? `${u.code} · ${u.name}` : u.code] as const)} value={unit} onChange={setUnit} clearable />
            </View>
          ) : null}
        </Card>

        <Card style={{ gap: 12 }}>
          <View style={{ gap: 6 }}>
            <T style={styles.label}>Le semis est-il fait ?</T>
            <Chips label="Semis fait" options={[["yes", "Oui, semé"], ["no", "Pas encore"]] as const} value={sown} onChange={setSown} />
          </View>
          {sown ? (
            <View style={{ gap: 6 }}>
              <T style={styles.label}>{sown === "yes" ? "Date de semis" : "Semis prévu le (facultatif)"}</T>
              <DateField label={sown === "yes" ? "Date de semis" : "Date de semis prévue"} value={date} onChange={setDate} max={sown === "yes" ? todayIso() : undefined} />
            </View>
          ) : null}
          <View style={{ gap: 6 }}>
            <T style={styles.label}>Surface cultivée en m² (vide : toute la parcelle)</T>
            <Input accessibilityLabel="Surface cultivée en m²" keyboardType="decimal-pad" placeholder="ex. 5000" value={area} onChangeText={setArea} />
          </View>
          <View style={{ gap: 6 }}>
            <T style={styles.label}>Culture associée ?</T>
            <Chips
              label="Culture associée"
              options={[["no", "Non"], ["yes", "Oui, partage la surface d'un autre cycle"]] as const}
              value={shared}
              onChange={(v) => setShared((v || "no") as "yes" | "no")}
            />
          </View>
        </Card>

        {crop && (preview || previewing) ? (
          <Card style={{ gap: 12, borderColor: exceeds ? colors.danger : colors.line }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <T style={[styles.label, { flex: 1 }]}>Prévisions</T>
              {previewing ? <ActivityIndicator color={colors.forest} size="small" /> : null}
            </View>
            {preview ? (
              <>
                {preview.area.capacity_m2 !== null ? (
                  <PreviewRow
                    Icon={exceeds ? TriangleAlert : Ruler}
                    tone={exceeds ? colors.danger : colors.forest}
                    title={
                      exceeds
                        ? `Surface dépassée : il reste ${formatHa(preview.area.free_m2 ?? 0)} libre`
                        : `Surface libre : ${formatHa(preview.area.free_m2 ?? 0)} sur ${formatHa(preview.area.capacity_m2)}`
                    }
                    sub={exceeds ? "Réduisez la surface, ou indiquez une culture associée." : `Ce cycle : ${formatHa(preview.area.cycle_m2 ?? 0)}`}
                  />
                ) : null}
                <PreviewRow
                  Icon={CalendarClock}
                  tone={colors.forest}
                  title={preview.harvest_forecast.date ? `Récolte vers le ${shortDate(preview.harvest_forecast.date)}` : "Date de récolte : pas encore calculable"}
                  sub={
                    preview.harvest_forecast.date
                      ? `Entre le ${shortDate(preview.harvest_forecast.date_from)} et le ${shortDate(preview.harvest_forecast.date_to)} · ${preview.harvest_forecast.source_label}`
                      : "Indiquez la date de semis (et la variété)."
                  }
                />
                <PreviewRow
                  Icon={Scale}
                  tone={colors.forest}
                  title={preview.yield_estimate.estimate_kg ? `Rendement prévu : ${formatKg(preview.yield_estimate.estimate_kg)}` : "Rendement prévu : pas de référence"}
                  sub={
                    preview.yield_estimate.estimate_kg
                      ? `${formatKg(preview.yield_estimate.low_kg)} à ${formatKg(preview.yield_estimate.high_kg)} · ${preview.yield_estimate.basis_label}`
                      : "Aucun rendement de référence pour cette culture et cette zone."
                  }
                />
              </>
            ) : null}
          </Card>
        ) : null}

        <Card style={{ gap: 12 }}>
          <View style={{ gap: 6 }}>
            <T style={styles.label}>Semence</T>
            <Chips label="Semence" options={Object.entries(SEED_SOURCES) as [string, string][]} value={seed} onChange={setSeed} clearable />
          </View>
          <View style={{ gap: 6 }}>
            <T style={styles.label}>Implantation</T>
            <Chips label="Implantation" options={Object.entries(PLANTING_METHODS) as [string, string][]} value={planting} onChange={setPlanting} clearable />
          </View>
          <View style={{ gap: 6 }}>
            <T style={styles.label}>Saison précédente</T>
            <Chips label="Saison précédente" options={[["fallow", "Jachère"], ...crops.map((c) => [c.code, c.name_fr] as [string, string])]} value={previous} onChange={setPrevious} clearable />
          </View>
        </Card>

        <Button label="Enregistrer le cycle" icon={<Check size={18} color="#fff" />} disabled={!crop || !sown || (sown === "yes" && !date) || !parcel || needsVariety || exceeds} loading={busy} onPress={submit} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function PreviewRow({ Icon, tone, title, sub }: { Icon: typeof Scale; tone: string; title: string; sub: string }) {
  return (
    <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
      <View style={[styles.previewIcon, { backgroundColor: tone === colors.danger ? colors.dangerBg : colors.brand50 }]}>
        <Icon size={20} color={tone} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <T style={{ fontSize: 15, fontWeight: "600", color: tone === colors.danger ? colors.danger : colors.ink }}>{title}</T>
        <T style={{ fontSize: 13, color: colors.muted }}>{sub}</T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: "700" },
  previewIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
});
