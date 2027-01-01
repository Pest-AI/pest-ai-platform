import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Check, ChevronLeft, Clock, Image as ImageIcon, Send, X } from "lucide-react-native";
import { useCallback, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PartArt, type PartArtKind } from "@/components/home-art";
import { bandTitleStyle } from "@/components/agent-ui";
import { T } from "@/components/ui";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { sendDiagnostic } from "@/lib/diagnostic-send";
import { plantPartLabel } from "@/lib/diagnostics";
import { type Eligibility } from "@/lib/eligibility";
import { type Pack } from "@/lib/itinerary";
import { formColumn } from "@/lib/layout";
import { cachedGet, cachedOnly } from "@/lib/offline-cache";
import { type LocalFile, choosePhoto, previewUri, takePhoto } from "@/lib/photos";
import { maladieParcels } from "@/lib/producer-diag";
import { useSession } from "@/lib/session";
import { colors } from "@/theme";

const MAX_PHOTOS = 3;
/** Fond du viseur : vert forêt très foncé (marque PEST AI), pas de noir ni de bleu. */
const DARK_FOREST = "#0B2E1F";
const PARTS: readonly (readonly [PartArtKind, string])[] = [
  ["leaf", "Feuille"],
  ["stem", "Tige"],
  ["root", "Racine"],
  ["flower", "Fleur"],
];

/**
 * Photo d'une plante malade (lot 20C, maquette « Photo de la plante ») : le producteur choisit
 * la partie malade, prend une à trois photos et les envoie. L'IA les regarde, puis l'agronome
 * répond ; les produits et les doses viennent toujours de l'agronome. Sans réseau, la demande
 * part au retour du réseau.
 */
export default function DiseasePhotoScreen() {
  const { parcelle } = useLocalSearchParams<{ parcelle?: string }>();
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [elig, setElig] = useState<Eligibility | null>(null);
  const [fields, setFields] = useState<Pack | null>(null);
  const [parcelId, setParcelId] = useState(parcelle ?? "");
  const [part, setPart] = useState<PartArtKind>("leaf");
  const [photos, setPhotos] = useState<LocalFile[]>([]);
  const [consent, setConsent] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!workspace) return;
      void cachedGet<Eligibility>(api, "/api/v1/me/diagnostic-eligibility/", { workspace })
        .then((r) => setElig(r.data))
        .catch(() => undefined);
      void cachedGet<Pack>(api, "/api/v1/me/fields/", { workspace })
        .then((r) => setFields(r.data))
        .catch(() => cachedOnly<Pack>("/api/v1/me/fields/", { workspace }).then(setFields));
    }, [workspace]),
  );

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;
  if (workspace !== "personal") return <Redirect href={parcelle ? `/diagnostic/nouveau?parcelle=${parcelle}` : "/diagnostic/nouveau"} />;

  const options = maladieParcels(elig, fields);
  const chosen = options.find((o) => o.id === parcelId) ?? options.find((o) => o.allowed) ?? options[0];
  const blocked = chosen && !chosen.allowed;

  async function add(gallery: boolean) {
    setError(null);
    try {
      const f = gallery ? await choosePhoto() : await takePhoto();
      if (f) setPhotos((p) => [...p, f].slice(-MAX_PHOTOS));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Photo impossible.");
    }
  }

  async function send() {
    if (!chosen || !photos.length || !consent) return;
    setBusy(true);
    setError(null);
    try {
      const sent = await sendDiagnostic({
        workspace: workspace as string,
        parcel: { id: chosen.id, agroid: chosen.agroid, local_name: chosen.name },
        cycle: chosen.cycle,
        crop: chosen.cycle ? undefined : chosen.cropCode,
        part,
        partLabel: plantPartLabel(part),
        photos,
        cropName: chosen.crop,
        consent: true,
      });
      if (sent.diagnostic) router.replace({ pathname: "/diagnostic/[id]", params: { id: sent.diagnostic } });
      else router.replace({ pathname: "/diagnostic", params: { envoye: "1" } });
    } catch (e) {
      if (e instanceof SessionExpiredError) return expire();
      if (e instanceof NetworkError) setError("Pas de réseau : rien n'est perdu, réessayez.");
      else setError(e instanceof ApiError ? e.message : "Envoi impossible.");
    } finally {
      setBusy(false);
    }
  }

  const last = photos[photos.length - 1];

  return (
    <View style={{ flex: 1, backgroundColor: DARK_FOREST }}>
      <ScrollView contentContainerStyle={[formColumn, { paddingTop: insets.top + 18, paddingHorizontal: 20, paddingBottom: insets.bottom + 20, gap: 16, flexGrow: 1 }]}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/accueil"))} accessibilityRole="button" accessibilityLabel="Retour" style={styles.round}>
            <ChevronLeft size={24} color="#fff" />
          </Pressable>
          <T style={[bandTitleStyle, { flex: 1 }]} numberOfLines={1} accessibilityRole="header">
            Photo de la plante
          </T>
        </View>

        {options.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {options.map((o) => {
              const on = o.id === chosen?.id;
              return (
                <Pressable
                  key={o.id}
                  onPress={() => setParcelId(o.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  style={[styles.chip, on && { backgroundColor: colors.gold }, !o.allowed && { opacity: 0.5 }]}
                >
                  <T style={{ color: on ? colors.night : "#fff", fontWeight: "600" }} numberOfLines={1}>
                    {[o.name, o.crop].filter(Boolean).join(" · ")}
                  </T>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : chosen ? (
          <T style={{ color: colors.onForestMuted, fontWeight: "600" }}>{[chosen.name, chosen.crop].filter(Boolean).join(" · ")}</T>
        ) : null}

        <View style={styles.viewer}>
          {last ? (
            <Image source={{ uri: previewUri(last) }} style={styles.photo} resizeMode="cover" accessibilityLabel="Dernière photo prise" />
          ) : (
            <>
              <View style={styles.ghost}>
                <PartArt kind={part} size={150} />
              </View>
              <T style={styles.tip}>De près, la partie malade bien nette, à la lumière du jour</T>
            </>
          )}
          <View style={[styles.corner, { top: 16, left: 16, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 14 }]} />
          <View style={[styles.corner, { top: 16, right: 16, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 14 }]} />
          <View style={[styles.corner, { bottom: 16, left: 16, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 14 }]} />
          <View style={[styles.corner, { bottom: 16, right: 16, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 14 }]} />
          {photos.length ? (
            <View style={styles.thumbs}>
              {photos.map((p, i) => (
                <View key={p.key}>
                  <Image source={{ uri: previewUri(p) }} style={styles.thumb} accessibilityLabel={`Photo ${i + 1}`} />
                  <Pressable onPress={() => setPhotos(photos.filter((_, j) => j !== i))} accessibilityRole="button" accessibilityLabel={`Retirer la photo ${i + 1}`} style={styles.remove}>
                    <X size={12} color="#fff" strokeWidth={3} />
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        <View style={{ flexDirection: "row", justifyContent: "space-between" }} accessibilityRole="radiogroup" accessibilityLabel="Partie malade">
          {PARTS.map(([value, label]) => {
            const on = part === value;
            return (
              <Pressable key={value} onPress={() => setPart(value)} accessibilityRole="radio" accessibilityState={{ selected: on }} style={{ alignItems: "center", gap: 6, width: "23%" }}>
                <View style={[styles.part, on && styles.partOn]}>
                  <PartArt kind={value} size={44} />
                </View>
                <T style={{ color: on ? colors.gold : "#fff", fontSize: 13, fontWeight: on ? "600" : "400" }}>{label}</T>
              </Pressable>
            );
          })}
        </View>

        {blocked ? <T style={styles.warn}>{chosen.message}</T> : null}
        {!options.length && elig ? <T style={styles.warn}>Pas de culture en cours : demandez à votre agent (Aide).</T> : null}
        {error ? <T style={styles.warn}>{error}</T> : null}

        <View style={{ flex: 1 }} />
        {photos.length ? (
          <>
            <Pressable onPress={() => setConsent(!consent)} accessibilityRole="checkbox" accessibilityState={{ checked: consent }} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={[styles.box, consent && { backgroundColor: colors.gold, borderColor: colors.gold }]}>{consent ? <Check size={16} color={colors.night} strokeWidth={3} /> : null}</View>
              <T style={{ flex: 1, color: colors.onForestMuted, fontSize: 13, fontWeight: "500" }}>J&apos;accepte que PEST AI analyse mes photos pour me répondre.</T>
            </Pressable>
            <Pressable
              onPress={() => void send()}
              disabled={busy || !consent || !chosen || blocked}
              accessibilityRole="button"
              style={({ pressed }) => [styles.send, (busy || !consent || !chosen || blocked) && { opacity: 0.45 }, pressed && { opacity: 0.85 }]}
            >
              {busy ? <ActivityIndicator color={colors.night} /> : <Send size={22} color={colors.night} />}
              <T style={{ color: colors.night, fontSize: 18, fontWeight: "600" }}>Envoyer à l&apos;agronome</T>
            </Pressable>
          </>
        ) : null}
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 10 }}>
          <Pressable onPress={() => void add(true)} accessibilityRole="button" accessibilityLabel="Choisir une photo du téléphone" style={styles.side}>
            <ImageIcon size={26} color="#fff" />
          </Pressable>
          <Pressable onPress={() => void add(false)} disabled={photos.length >= MAX_PHOTOS} accessibilityRole="button" accessibilityLabel="Prendre une photo" style={[styles.shutter, photos.length >= MAX_PHOTOS && { opacity: 0.4 }]}>
            <View style={styles.shutterIn} />
          </Pressable>
          <Pressable onPress={() => router.push("/diagnostic")} accessibilityRole="button" accessibilityLabel="Mes diagnostics" style={styles.side}>
            <Clock size={26} color="#fff" />
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  round: { width: 48, height: 48, borderRadius: 24, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  chip: { height: 40, paddingHorizontal: 14, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.12)", justifyContent: "center", maxWidth: 220 },
  viewer: { height: 380, borderRadius: 30, backgroundColor: "#124430", alignItems: "center", justifyContent: "center", overflow: "hidden" },
  photo: { width: "100%", height: "100%" },
  tip: { color: colors.onForestMuted, fontSize: 14, fontWeight: "500", textAlign: "center", paddingHorizontal: 48, marginTop: 220 },
  corner: { position: "absolute", width: 44, height: 44, borderColor: colors.gold },
  thumbs: { position: "absolute", bottom: 72, left: 0, right: 0, flexDirection: "row", justifyContent: "center", gap: 8 },
  thumb: { width: 52, height: 52, borderRadius: 12, borderWidth: 2, borderColor: "#fff" },
  remove: { position: "absolute", top: -6, right: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: colors.danger, alignItems: "center", justifyContent: "center" },
  part: { width: 64, height: 64, borderRadius: 20, backgroundColor: "#F3F7F4", alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: "transparent" },
  partOn: { backgroundColor: "#FFF3D1", borderColor: colors.gold },
  ghost: { position: "absolute", opacity: 0.35 },
  warn: { color: "#FFD27A", fontSize: 14, fontWeight: "500", textAlign: "center" },
  box: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: colors.onForestMuted, alignItems: "center", justifyContent: "center" },
  send: { height: 62, borderRadius: 22, backgroundColor: colors.gold, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  side: { width: 56, height: 56, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  shutter: { width: 92, height: 92, borderRadius: 46, borderWidth: 5, borderColor: "#fff", alignItems: "center", justifyContent: "center" },
  shutterIn: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.gold },
});
