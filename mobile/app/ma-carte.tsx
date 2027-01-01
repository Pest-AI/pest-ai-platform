import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { Check, ChevronLeft, ChevronRight, Maximize, Route, Share2, Sprout, X } from "lucide-react-native";
import { useCallback, useRef, useState } from "react";
import { Modal, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RoundButton, bandTitleStyle } from "@/components/agent-ui";
import { BrandQr } from "@/components/brand-qr";
import { CropArt, type CropArtKind } from "@/components/home-art";
import { T } from "@/components/ui";
import { hectares } from "@/lib/format";
import type { Pack } from "@/lib/itinerary";
import { loadMyFields } from "@/lib/itinerary-data";
import { formColumn, useLayout } from "@/lib/layout";
import type { CachedParcel } from "@/lib/parcel-cache";
import { initials } from "@/lib/pin";
import { agroidUrl } from "@/lib/qr";
import { useSession } from "@/lib/session";
import { useSpaceData } from "@/lib/space-data";
import { colors, shadow, radius } from "@/theme";
import { ModalFrame } from "@/components/app-frame";

/**
 * Ma carte AgroID (lot 20A, maquette « Ma carte AgroID ») : une carte par champ enregistré, avec
 * son QR code, à montrer à l'agent, au magasin d'intrants ou à l'acheteur, ou à partager.
 * Lisible sans réseau (copie des champs gardée sur le téléphone).
 */
export default function MyCardScreen() {
  const { status, workspace, me } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useLayout(); // largeur du cadre de l'app, pas de la fenêtre
  const { snapshot } = useSpaceData();
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState<CachedParcel | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [pack, setPack] = useState<Pack | null>(null);
  const pager = useRef<{ scrollTo: (o: { x: number; animated?: boolean }) => void } | null>(null);

  // Lot 20E : la culture en cours de chaque champ, sur sa carte et dans la liste.
  useFocusEffect(
    useCallback(() => {
      if (workspace) void loadMyFields(workspace).then((r) => setPack(r.pack)).catch(() => undefined);
    }, [workspace]),
  );

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const cards = (snapshot?.parcels ?? []).filter((p) => p.agroid);
  const pageWidth = Math.min(width, 560) - 40;
  const name = `${me?.first_name ?? ""} ${me?.last_name ?? ""}`.trim();
  const current = cards[index];
  const cropsOf = (parcelId: string) => (pack?.cycles ?? []).filter((c) => c.parcel.id === parcelId);
  const goTo = (i: number) => {
    setIndex(i);
    pager.current?.scrollTo({ x: i * pageWidth, animated: true });
  };

  const share = async () => {
    if (!current?.agroid) return;
    const url = agroidUrl(current.agroid);
    const nav = Platform.OS === "web" && typeof window !== "undefined" ? (window.navigator as Navigator & { share?: (d: ShareData) => Promise<void> }) : null;
    try {
      if (nav?.share) await nav.share({ title: `AgroID ${current.agroid}`, text: `${current.local_name || "Mon champ"} · AgroID ${current.agroid}`, url });
      else if (nav?.clipboard) {
        await nav.clipboard.writeText(url);
        setNote("Lien copié.");
      }
    } catch {
      /* partage annulé */
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <View style={[styles.band, { height: insets.top + 230 }]} />
      <ScrollView contentContainerStyle={[formColumn, { paddingHorizontal: 20, paddingTop: insets.top + 18, paddingBottom: insets.bottom + 24, gap: 16 }]}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 8 }}>
          <RoundButton Icon={ChevronLeft} label="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace("/accueil"))} />
          <T style={bandTitleStyle} numberOfLines={1} accessibilityRole="header">
            Ma carte AgroID
          </T>
        </View>
        {cards.length ? (
          <>
            <ScrollView
              ref={pager as never}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / pageWidth))}
              onScroll={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / pageWidth))}
              scrollEventThrottle={64}
              style={{ width: pageWidth, alignSelf: "center" }}
            >
              {cards.map((p) => (
                <View key={p.id} style={[styles.card, { width: pageWidth }]}>
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", alignSelf: "stretch" }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <T style={{ fontSize: 15, fontWeight: "600", color: colors.forest }}>AgroID</T>
                      {cropsOf(p.id)[0] && CROP_ART.has(cropsOf(p.id)[0]?.crop_code ?? "") ? <CropArt kind={cropsOf(p.id)[0]?.crop_code as CropArtKind} size={26} /> : null}
                    </View>
                    {p.validation_status === "valid" ? (
                      <View style={styles.ok} accessibilityLabel="Vérifié par l'agent">
                        <Check size={16} color={colors.success} strokeWidth={2.8} />
                      </View>
                    ) : null}
                  </View>
                  <BrandQr value={agroidUrl(p.agroid as string)} size={Math.min(230, pageWidth - 70)} label={`QR code AgroID ${p.agroid}`} />
                  <T style={styles.code}>{p.agroid}</T>
                  <View style={styles.owner}>
                    <View style={styles.initials}>
                      <T style={{ color: "#fff", fontWeight: "600" }}>{initials(me?.first_name ?? "", me?.last_name ?? "")}</T>
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <T style={{ fontSize: 16, fontWeight: "600" }} numberOfLines={1}>
                        {name || "Mon champ"}
                      </T>
                      <T style={{ fontSize: 13, color: colors.muted }} numberOfLines={1}>
                        {[p.local_name, p.area_m2 ? hectares(Number(p.area_m2)) : "", ...cropsOf(p.id).map((c) => c.crop)].filter(Boolean).join(" · ")}
                      </T>
                    </View>
                  </View>
                </View>
              ))}
            </ScrollView>
            {cards.length > 1 ? (
              <View style={{ flexDirection: "row", justifyContent: "center", gap: 6 }} accessibilityLabel={`Champ ${index + 1} sur ${cards.length}`}>
                {cards.map((p, i) => (
                  <View key={p.id} style={[styles.pageDot, i === index && { width: 22, backgroundColor: colors.forest }]} />
                ))}
              </View>
            ) : null}
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Pressable onPress={() => current && setShown(current)} accessibilityRole="button" style={[styles.btn, { backgroundColor: colors.forest }]}>
                <Maximize size={20} color="#fff" />
                <T style={{ color: "#fff", fontSize: 16, fontWeight: "600" }}>Montrer</T>
              </Pressable>
              <Pressable onPress={() => void share()} accessibilityRole="button" style={[styles.btn, { backgroundColor: colors.canvas }]}>
                <Share2 size={20} color={colors.forest} />
                <T style={{ color: colors.forest, fontSize: 16, fontWeight: "600" }}>Partager</T>
              </Pressable>
            </View>
            {note ? <T style={{ textAlign: "center", color: colors.muted }}>{note}</T> : null}

            {cards.length > 1 ? (
              <>
                <T style={{ fontSize: 17, fontWeight: "600", marginTop: 6 }}>Mes champs</T>
                {cards.map((p, i) => {
                  const cycle = cropsOf(p.id)[0];
                  const art = cycle && CROP_ART.has(cycle.crop_code) ? (cycle.crop_code as CropArtKind) : null;
                  return (
                    <Pressable key={p.id} onPress={() => goTo(i)} accessibilityRole="button" accessibilityState={{ selected: i === index }} style={[styles.field, i === index && { borderColor: colors.gold }]}>
                      <View style={styles.fIcon}>
                        {art ? <CropArt kind={art} size={36} /> : <Sprout size={22} color={colors.forest} />}
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <T style={{ fontSize: 16, fontWeight: "600" }} numberOfLines={1}>
                          {p.local_name || cycle?.unit || "Mon champ"}
                        </T>
                        <T style={{ fontSize: 13, color: colors.muted, letterSpacing: 0.5 }} numberOfLines={1}>
                          {[p.agroid, cycle?.crop].filter(Boolean).join(" · ")}
                        </T>
                      </View>
                      <ChevronRight size={20} color={colors.muted} />
                    </Pressable>
                  );
                })}
              </>
            ) : null}
          </>
        ) : (
          <View style={[styles.card, { gap: 14 }]}>
            <T style={{ fontSize: 18, fontWeight: "600", textAlign: "center" }}>Pas encore de champ enregistré</T>
            <T style={{ color: colors.muted, textAlign: "center" }}>Votre agent trace votre champ, ou tracez-le vous-même : sa carte AgroID apparaîtra ici.</T>
            <Pressable onPress={() => router.push("/parcelles/nouvelle")} accessibilityRole="button" style={[styles.btn, { backgroundColor: colors.forest, alignSelf: "stretch", flex: 0 }]}>
              <Route size={20} color="#fff" />
              <T style={{ color: "#fff", fontSize: 16, fontWeight: "600" }}>Tracer mon champ</T>
            </Pressable>
          </View>
        )}
      </ScrollView>

      <Modal visible={Boolean(shown)} animationType="fade" onRequestClose={() => setShown(null)}>
        <ModalFrame>
        <Pressable onPress={() => setShown(null)} style={styles.full} accessibilityLabel="Fermer">
          {shown?.agroid ? (
            <>
              <BrandQr value={agroidUrl(shown.agroid)} size={Math.min(width - 48, 420)} label={`QR code AgroID ${shown.agroid}`} />
              <T style={[styles.code, { fontSize: 26, marginTop: 18 }]}>{shown.agroid}</T>
              <T style={{ color: colors.muted, marginTop: 6 }}>{shown.local_name}</T>
            </>
          ) : null}
          <View style={styles.close}>
            <X size={26} color={colors.ink} />
          </View>
        </Pressable>
        </ModalFrame>
      </Modal>
    </View>
  );
}

const CROP_ART = new Set<string>(["rice", "onion", "tomato", "maize", "chili", "cabbage", "potato", "okra", "sweet_potato"]);

const styles = StyleSheet.create({
  band: { position: "absolute", top: 0, left: 0, right: 0, backgroundColor: colors.forest, borderBottomLeftRadius: radius.xxl, borderBottomRightRadius: radius.xxl },
  card: { backgroundColor: colors.canvas, borderRadius: 30, padding: 20, alignItems: "center", gap: 12, ...shadow.card },
  ok: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  code: { fontSize: 20, fontWeight: "600", letterSpacing: 1.5, color: colors.ink },
  owner: { flexDirection: "row", alignItems: "center", gap: 12, alignSelf: "stretch", borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 },
  initials: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.forest, alignItems: "center", justifyContent: "center" },
  pageDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#C9D6CF" },
  btn: { flex: 1, height: 60, borderRadius: 22, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, ...shadow.card },
  full: { flex: 1, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", padding: 24 },
  field: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 72, borderRadius: 22, borderWidth: 2, borderColor: "transparent", backgroundColor: colors.canvas, padding: 12, ...shadow.card },
  fIcon: { width: 50, height: 50, borderRadius: 16, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  close: { position: "absolute", top: 40, right: 24, width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
});
