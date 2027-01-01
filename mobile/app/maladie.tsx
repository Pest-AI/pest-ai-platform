import {
  Redirect,
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import {
  Camera,
  Clock,
  Image as ImageIcon,
  Plus,
  Sparkles,
  X,
} from "lucide-react-native";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ShortcutArt } from "@/components/home-art";
import { HeaderButton, HeroCard, PageHeader } from "@/components/producer-ui";
import { T } from "@/components/ui";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { sendDiagnostic } from "@/lib/diagnostic-send";
import { type Eligibility } from "@/lib/eligibility";
import { type Pack } from "@/lib/itinerary";
import { formColumn } from "@/lib/layout";
import { cachedGet, cachedOnly } from "@/lib/offline-cache";
import {
  type LocalFile,
  choosePhoto,
  previewUri,
  takePhoto,
} from "@/lib/photos";
import { maladieParcels } from "@/lib/producer-diag";
import { useSession } from "@/lib/session";
import { colors, shadow } from "@/theme";

const MAX_PHOTOS = 3;

/**
 * Plante malade (lot 20C ; épuré le 01/01/2027) : une photo, un bouton. Le producteur ne choisit
 * plus la partie de la plante (l'IA la reconnaît) ; il peut ajouter jusqu'à trois photos. L'IA
 * regarde, puis l'agronome répond ; la réponse s'écoute. Les produits et les doses viennent
 * toujours de l'agronome. Sans réseau, la demande part au retour du réseau.
 */
export default function DiseasePhotoScreen() {
  const { parcelle } = useLocalSearchParams<{ parcelle?: string }>();
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [elig, setElig] = useState<Eligibility | null>(null);
  const [fields, setFields] = useState<Pack | null>(null);
  const [parcelId, setParcelId] = useState(parcelle ?? "");
  const [photos, setPhotos] = useState<LocalFile[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!workspace) return;
      void cachedGet<Eligibility>(api, "/api/v1/me/diagnostic-eligibility/", {
        workspace,
      })
        .then((r) => setElig(r.data))
        .catch(() => undefined);
      void cachedGet<Pack>(api, "/api/v1/me/fields/", { workspace })
        .then((r) => setFields(r.data))
        .catch(() =>
          cachedOnly<Pack>("/api/v1/me/fields/", { workspace }).then(setFields),
        );
    }, [workspace]),
  );

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;
  if (workspace !== "personal")
    return (
      <Redirect
        href={
          parcelle
            ? `/diagnostic/nouveau?parcelle=${parcelle}`
            : "/diagnostic/nouveau"
        }
      />
    );

  const options = maladieParcels(elig, fields);
  const chosen =
    options.find((o) => o.id === parcelId) ??
    options.find((o) => o.allowed) ??
    options[0];
  const blocked = Boolean(chosen && !chosen.allowed);
  const none = !options.length && Boolean(elig);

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
    if (!chosen || !photos.length || blocked) return;
    setBusy(true);
    setError(null);
    try {
      const sent = await sendDiagnostic({
        workspace: workspace as string,
        parcel: {
          id: chosen.id,
          agroid: chosen.agroid,
          local_name: chosen.name,
        },
        cycle: chosen.cycle,
        crop: chosen.cycle ? undefined : chosen.cropCode,
        part: "",
        partLabel: "",
        photos,
        cropName: chosen.crop,
        consent: true,
      });
      if (sent.diagnostic)
        router.replace({
          pathname: "/diagnostic/[id]",
          params: { id: sent.diagnostic },
        });
      else router.replace({ pathname: "/diagnostic", params: { envoye: "1" } });
    } catch (e) {
      if (e instanceof SessionExpiredError) return expire();
      if (e instanceof NetworkError)
        setError("Pas de réseau : rien n'est perdu, réessayez.");
      else setError(e instanceof ApiError ? e.message : "Envoi impossible.");
    } finally {
      setBusy(false);
    }
  }

  const main = photos[photos.length - 1];
  const canSend = Boolean(chosen) && !blocked && !busy;

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingBottom: insets.bottom + 20,
        }}
      >
        <PageHeader
          title="Plante malade"
          right={
            <HeaderButton
              Icon={Clock}
              label="Mes diagnostics"
              onPress={() => router.push("/diagnostic")}
            />
          }
        />
        <View style={[formColumn, { flex: 1, paddingHorizontal: 18, gap: 14 }]}>
          {options.length > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
              accessibilityRole="radiogroup"
              accessibilityLabel="Champ"
            >
              {options.map((o) => {
                const on = o.id === chosen?.id;
                return (
                  <Pressable
                    key={o.id}
                    onPress={() => setParcelId(o.id)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    style={[
                      styles.chip,
                      on && { backgroundColor: colors.forest },
                      !o.allowed && { opacity: 0.5 },
                    ]}
                  >
                    <T
                      style={{
                        color: on ? "#fff" : colors.ink,
                        fontWeight: "500",
                      }}
                      numberOfLines={1}
                    >
                      {[o.crop, o.name].filter(Boolean).join(" · ")}
                    </T>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          <HeroCard style={styles.viewer}>
            {main ? (
              <>
                <Image
                  source={{ uri: previewUri(main) }}
                  style={StyleSheet.absoluteFill}
                  resizeMode="cover"
                  accessibilityLabel="Photo de la plante"
                />
                <Pressable
                  onPress={() => setPhotos(photos.slice(0, -1))}
                  accessibilityRole="button"
                  accessibilityLabel="Reprendre la photo"
                  style={styles.retake}
                >
                  <X size={20} color={colors.night} strokeWidth={2.4} />
                </Pressable>
                <View style={styles.thumbs}>
                  {photos.slice(0, -1).map((p, i) => (
                    <Pressable
                      key={p.key}
                      onPress={() =>
                        setPhotos(photos.filter((_, j) => j !== i))
                      }
                      accessibilityRole="button"
                      accessibilityLabel={`Retirer la photo ${i + 1}`}
                    >
                      <Image
                        source={{ uri: previewUri(p) }}
                        style={styles.thumb}
                      />
                    </Pressable>
                  ))}
                  {photos.length < MAX_PHOTOS ? (
                    <Pressable
                      onPress={() => void add(false)}
                      accessibilityRole="button"
                      accessibilityLabel="Ajouter une photo"
                      style={[styles.thumb, styles.addThumb]}
                    >
                      <Plus size={22} color={colors.night} strokeWidth={2.4} />
                    </Pressable>
                  ) : null}
                </View>
              </>
            ) : (
              <>
                <View
                  style={[
                    styles.corner,
                    {
                      top: 18,
                      left: 18,
                      borderTopWidth: 3,
                      borderLeftWidth: 3,
                      borderTopLeftRadius: 16,
                    },
                  ]}
                />
                <View
                  style={[
                    styles.corner,
                    {
                      top: 18,
                      right: 18,
                      borderTopWidth: 3,
                      borderRightWidth: 3,
                      borderTopRightRadius: 16,
                    },
                  ]}
                />
                <View
                  style={[
                    styles.corner,
                    {
                      bottom: 18,
                      left: 18,
                      borderBottomWidth: 3,
                      borderLeftWidth: 3,
                      borderBottomLeftRadius: 16,
                    },
                  ]}
                />
                <View
                  style={[
                    styles.corner,
                    {
                      bottom: 18,
                      right: 18,
                      borderBottomWidth: 3,
                      borderRightWidth: 3,
                      borderBottomRightRadius: 16,
                    },
                  ]}
                />
                <View style={styles.art}>
                  <ShortcutArt kind="diag" size={96} />
                </View>
                <T style={styles.lead}>Photographiez la partie malade</T>
                <T style={styles.tip}>De près, en plein jour</T>
              </>
            )}
          </HeroCard>

          {chosen && options.length === 1 ? (
            <T
              style={{ textAlign: "center", color: colors.muted, fontSize: 14 }}
            >
              {[chosen.crop, chosen.name].filter(Boolean).join(" · ")}
            </T>
          ) : null}
          {blocked || none ? (
            <View style={styles.note}>
              <T
                style={{
                  color: colors.warning,
                  fontSize: 15,
                  fontWeight: "500",
                  textAlign: "center",
                }}
              >
                {none
                  ? "Pas de culture en cours sur vos champs."
                  : chosen?.message}
              </T>
              <Pressable
                onPress={() => router.push("/demande-aide")}
                accessibilityRole="button"
                hitSlop={8}
              >
                <T
                  style={{
                    color: colors.forest,
                    fontSize: 15,
                    fontWeight: "600",
                  }}
                >
                  Demander de l&apos;aide à mon agent
                </T>
              </Pressable>
            </View>
          ) : null}
          {error ? (
            <T
              style={{
                color: colors.danger,
                fontSize: 14,
                fontWeight: "500",
                textAlign: "center",
              }}
            >
              {error}
            </T>
          ) : null}

          <View style={{ flex: 1 }} />
          {blocked || none ? null : main ? (
            <>
              <Pressable
                onPress={() => void send()}
                disabled={!canSend}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.primary,
                  !canSend && { opacity: 0.5 },
                  pressed && { opacity: 0.88 },
                ]}
              >
                {busy ? (
                  <ActivityIndicator color={colors.night} />
                ) : (
                  <Sparkles size={22} color={colors.night} strokeWidth={2.2} />
                )}
                <T style={styles.primaryText}>Lancer le diagnostic</T>
              </Pressable>
              <T style={styles.consent}>
                En lançant, vous acceptez que PEST AI analyse vos photos pour
                vous répondre.
              </T>
            </>
          ) : (
            <>
              <Pressable
                onPress={() => void add(false)}
                accessibilityRole="button"
                accessibilityLabel="Prendre une photo"
                style={({ pressed }) => [
                  styles.primary,
                  pressed && { opacity: 0.88 },
                ]}
              >
                <Camera size={24} color={colors.night} strokeWidth={2.2} />
                <T style={styles.primaryText}>Prendre la photo</T>
              </Pressable>
              <Pressable
                onPress={() => void add(true)}
                accessibilityRole="button"
                style={styles.secondary}
              >
                <ImageIcon size={18} color={colors.forest} strokeWidth={2.2} />
                <T
                  style={{
                    color: colors.forest,
                    fontSize: 15,
                    fontWeight: "500",
                  }}
                >
                  Choisir dans la galerie
                </T>
              </Pressable>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: colors.canvas,
    justifyContent: "center",
    maxWidth: 240,
    ...shadow.card,
  },
  viewer: {
    height: 420,
    padding: 0,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    gap: 6,
  },
  corner: {
    position: "absolute",
    width: 46,
    height: 46,
    borderColor: colors.gold,
  },
  art: {
    width: 132,
    height: 132,
    borderRadius: 40,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  lead: {
    color: "#fff",
    fontSize: 21,
    fontWeight: "500",
    textAlign: "center",
    paddingHorizontal: 36,
  },
  tip: { color: colors.onForestMuted, fontSize: 15, textAlign: "center" },
  retake: {
    position: "absolute",
    top: 14,
    right: 14,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
  thumbs: {
    position: "absolute",
    bottom: 14,
    left: 14,
    flexDirection: "row",
    gap: 8,
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: "#fff",
  },
  addThumb: {
    backgroundColor: "rgba(255,255,255,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
  note: {
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.warningBg,
    borderRadius: 22,
    padding: 16,
  },
  primary: {
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.gold,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  primaryText: { color: colors.night, fontSize: 18, fontWeight: "600" },
  secondary: {
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  consent: {
    color: colors.muted,
    fontSize: 12.5,
    textAlign: "center",
    paddingHorizontal: 12,
  },
});
