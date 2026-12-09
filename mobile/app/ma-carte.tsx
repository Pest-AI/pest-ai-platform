import { Redirect, useRouter } from "expo-router";
import { Check, ChevronLeft, Maximize, Route, Share2, X } from "lucide-react-native";
import { useState } from "react";
import { Modal, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RoundButton } from "@/components/agent-ui";
import { QrCode } from "@/components/qr-code";
import { T } from "@/components/ui";
import { hectares } from "@/lib/format";
import { formColumn } from "@/lib/layout";
import type { CachedParcel } from "@/lib/parcel-cache";
import { initials } from "@/lib/pin";
import { agroidUrl } from "@/lib/qr";
import { useSession } from "@/lib/session";
import { useSpaceData } from "@/lib/space-data";
import { colors, shadow } from "@/theme";

/**
 * Ma carte AgroID (lot 20A, maquette « Ma carte AgroID ») : une carte par champ enregistré, avec
 * son QR code, à montrer à l'agent, au magasin d'intrants ou à l'acheteur, ou à partager.
 * Lisible sans réseau (copie des champs gardée sur le téléphone).
 */
export default function MyCardScreen() {
  const { status, workspace, me } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { snapshot } = useSpaceData();
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState<CachedParcel | null>(null);
  const [note, setNote] = useState<string | null>(null);

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const cards = (snapshot?.parcels ?? []).filter((p) => p.agroid);
  const pageWidth = Math.min(width, 560) - 40;
  const name = `${me?.first_name ?? ""} ${me?.last_name ?? ""}`.trim();
  const current = cards[index];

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
      <ScrollView contentContainerStyle={[formColumn, { paddingHorizontal: 20, paddingTop: insets.top + 14, paddingBottom: insets.bottom + 24, gap: 16 }]}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 8 }}>
          <RoundButton Icon={ChevronLeft} label="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace("/accueil"))} />
          <T style={{ color: "#fff", fontSize: 22, fontWeight: "700" }} accessibilityRole="header">
            Ma carte AgroID
          </T>
        </View>
        {cards.length ? (
          <>
            <ScrollView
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
                    <T style={{ fontSize: 15, fontWeight: "700", color: colors.forest }}>AgroID</T>
                    {p.validation_status === "valid" ? (
                      <View style={styles.ok} accessibilityLabel="Vérifié par l'agent">
                        <Check size={16} color={colors.success} strokeWidth={2.8} />
                      </View>
                    ) : null}
                  </View>
                  <QrCode value={agroidUrl(p.agroid as string)} size={Math.min(220, pageWidth - 80)} label={`QR code AgroID ${p.agroid}`} />
                  <T style={styles.code}>{p.agroid}</T>
                  <View style={styles.owner}>
                    <View style={styles.initials}>
                      <T style={{ color: "#fff", fontWeight: "700" }}>{initials(me?.first_name ?? "", me?.last_name ?? "")}</T>
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <T style={{ fontSize: 16, fontWeight: "700" }} numberOfLines={1}>
                        {name || "Mon champ"}
                      </T>
                      <T style={{ fontSize: 13, color: colors.muted }} numberOfLines={1}>
                        {[p.local_name, p.area_m2 ? hectares(Number(p.area_m2)) : ""].filter(Boolean).join(" · ")}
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
                <T style={{ color: "#fff", fontSize: 16, fontWeight: "700" }}>Montrer</T>
              </Pressable>
              <Pressable onPress={() => void share()} accessibilityRole="button" style={[styles.btn, { backgroundColor: colors.canvas }]}>
                <Share2 size={20} color={colors.forest} />
                <T style={{ color: colors.forest, fontSize: 16, fontWeight: "700" }}>Partager</T>
              </Pressable>
            </View>
            {note ? <T style={{ textAlign: "center", color: colors.muted, fontWeight: "700" }}>{note}</T> : null}
          </>
        ) : (
          <View style={[styles.card, { gap: 14 }]}>
            <T style={{ fontSize: 18, fontWeight: "700", textAlign: "center" }}>Pas encore de champ enregistré</T>
            <T style={{ color: colors.muted, textAlign: "center", fontWeight: "700" }}>Votre agent trace votre champ, ou tracez-le vous-même : sa carte AgroID apparaîtra ici.</T>
            <Pressable onPress={() => router.push("/parcelles/nouvelle")} accessibilityRole="button" style={[styles.btn, { backgroundColor: colors.forest, alignSelf: "stretch", flex: 0 }]}>
              <Route size={20} color="#fff" />
              <T style={{ color: "#fff", fontSize: 16, fontWeight: "700" }}>Tracer mon champ</T>
            </Pressable>
          </View>
        )}
      </ScrollView>

      <Modal visible={Boolean(shown)} animationType="fade" onRequestClose={() => setShown(null)}>
        <Pressable onPress={() => setShown(null)} style={styles.full} accessibilityLabel="Fermer">
          {shown?.agroid ? (
            <>
              <QrCode value={agroidUrl(shown.agroid)} size={Math.min(width - 48, 420)} label={`QR code AgroID ${shown.agroid}`} />
              <T style={[styles.code, { fontSize: 26, marginTop: 18 }]}>{shown.agroid}</T>
              <T style={{ color: colors.muted, fontWeight: "700", marginTop: 6 }}>{shown.local_name}</T>
            </>
          ) : null}
          <View style={styles.close}>
            <X size={26} color={colors.ink} />
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { position: "absolute", top: 0, left: 0, right: 0, backgroundColor: colors.forest, borderBottomLeftRadius: 36, borderBottomRightRadius: 36 },
  card: { backgroundColor: colors.canvas, borderRadius: 30, padding: 20, alignItems: "center", gap: 12, ...shadow.card },
  ok: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  code: { fontSize: 20, fontWeight: "700", letterSpacing: 1.5, color: colors.ink },
  owner: { flexDirection: "row", alignItems: "center", gap: 12, alignSelf: "stretch", borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 },
  initials: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.forest, alignItems: "center", justifyContent: "center" },
  pageDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#C9D6CF" },
  btn: { flex: 1, height: 60, borderRadius: 22, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, ...shadow.card },
  full: { flex: 1, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", padding: 24 },
  close: { position: "absolute", top: 40, right: 24, width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
});
