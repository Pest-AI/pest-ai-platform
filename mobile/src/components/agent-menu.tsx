/**
 * Menu de l'agent (les trois traits en haut de l'accueil ; présentation du 02/01/2027, sur le
 * modèle d'un menu latéral d'app grand public) : un bandeau vert avec la langue, le profil, le
 * numéro, « Changer d'espace » et la version ; puis une liste simple, chaque ligne avec son icône
 * dans un rond et une flèche (ou le nombre en attente) ; « Se déconnecter » en dernier. Le panneau
 * glisse depuis la gauche ; toucher l'ombre le ferme.
 */
import Constants from "expo-constants";
import { useRouter } from "expo-router";
import {
  ArrowRight,
  Bell,
  CalendarCheck2,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  CloudUpload,
  Inbox,
  KeyRound,
  LifeBuoy,
  Lock,
  LogOut,
  Pencil,
  UserRound,
  type LucideIcon,
} from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { T, initialsOf } from "@/components/ui";
import { confirmLogout } from "@/lib/confirm";
import { roleLabel } from "@/lib/labels";
import { formatPhone } from "@/lib/phone";
import { LANG_SHORT, asLang } from "@/lib/producer-lang";
import { useSession } from "@/lib/session";
import { colors } from "@/theme";

type Item = { Icon: LucideIcon; label: string; go: string; badge?: number };

const PANEL = 340;

export function AgentMenu({ open, onClose, unread = 0, help = 0, waiting = 0 }: { open: boolean; onClose: () => void; unread?: number; help?: number; waiting?: number }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { me, workspace, signOut } = useSession();
  const membership = me?.memberships.find((m) => m.workspace === workspace);
  const orgs = me?.memberships.filter((m) => m.status === "active").length ?? 0;
  const version = Constants.expoConfig?.version;

  // Glisse depuis la gauche à l'ouverture, repart à gauche à la fermeture.
  const [shown, setShown] = useState(open);
  const slide = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (open) setShown(true);
    Animated.timing(slide, { toValue: open ? 1 : 0, duration: open ? 240 : 180, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(({ finished }) => {
      if (finished && !open) setShown(false);
    });
  }, [open, slide]);

  const items: Item[] = [
    { Icon: UserRound, label: "Mon profil", go: "/profil" },
    { Icon: Bell, label: "Notifications", go: "/notifications", badge: unread },
    { Icon: Inbox, label: "Demandes d'aide", go: "/demandes", badge: help },
    { Icon: CalendarCheck2, label: "Mon programme", go: "/programme" },
    { Icon: CalendarDays, label: "Mon agenda", go: "/agenda" },
    { Icon: CloudUpload, label: "Envois en attente", go: "/envois", badge: waiting },
    { Icon: Lock, label: me?.has_pin ? "Mon code PIN" : "Choisir mon code PIN", go: "/code-pin" },
    { Icon: KeyRound, label: "Mot de passe", go: "/mot-de-passe" },
    { Icon: LifeBuoy, label: "Aide et support", go: "/support" },
  ];

  const go = (path: string) => {
    onClose();
    router.push(path as never);
  };
  const name = `${me?.first_name ?? ""} ${me?.last_name ?? ""}`.trim() || "Mon compte";
  const where = [membership?.organization_name, membership ? roleLabel(membership.roles ?? []) : null].filter(Boolean).join(" · ");

  return (
    <Modal visible={shown} transparent animationType="none" onRequestClose={onClose}>
      <View style={{ flex: 1, flexDirection: "row" }}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(17,24,20,0.5)", opacity: slide }]} />
        <Animated.View
          style={[styles.panel, { paddingBottom: insets.bottom + 12, transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [-PANEL - 40, 0] }) }] }]}
          accessibilityViewIsModal
        >
          <View style={[styles.band, { paddingTop: insets.top + 14 }]}>
            <View style={{ flexDirection: "row", justifyContent: "flex-end" }}>
              <Pressable onPress={() => go("/profil")} accessibilityRole="button" accessibilityLabel="Langue, changer dans Mon profil" style={styles.lang}>
                <T style={{ color: colors.night, fontSize: 15, fontWeight: "600" }}>{LANG_SHORT[asLang(me?.preferred_language)]}</T>
                <ChevronDown size={16} color={colors.night} strokeWidth={2.4} />
              </Pressable>
            </View>
            <View style={styles.me}>
              <Pressable onPress={() => go("/profil")} accessibilityRole="button" accessibilityLabel="Mon profil" style={styles.avatar}>
                <T style={{ color: colors.forest, fontSize: 26, fontWeight: "600" }}>{initialsOf(me?.first_name ?? "", me?.last_name ?? "")}</T>
                <View style={styles.edit}>
                  <Pencil size={13} color={colors.night} strokeWidth={2.4} />
                </View>
              </Pressable>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <T style={{ color: colors.onForestMuted, fontSize: 16 }} numberOfLines={1}>
                  {name}
                </T>
                {me?.phone_number ? (
                  <T style={{ color: "#fff", fontSize: 21, fontWeight: "600" }} numberOfLines={1}>
                    {formatPhone(me.phone_number)}
                  </T>
                ) : null}
                {where ? (
                  <T style={{ color: colors.onForestMuted, fontSize: 13 }} numberOfLines={1}>
                    {where}
                  </T>
                ) : null}
              </View>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4 }}>
              <Pressable onPress={() => go("/espaces")} accessibilityRole="button" style={({ pressed }) => [styles.switch, pressed && { opacity: 0.8 }]}>
                <T style={{ color: "#fff", fontSize: 14.5, fontWeight: "500" }}>{orgs > 1 ? "Changer d'espace" : "Mes espaces"}</T>
                <ArrowRight size={16} color="#fff" strokeWidth={2.2} />
              </Pressable>
              {version ? <T style={{ color: colors.onForestMuted, fontSize: 12.5 }}>Version {version}</T> : null}
            </View>
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 }}>
            {items.map((it) => (
              <Pressable
                key={it.label}
                onPress={() => go(it.go)}
                accessibilityRole="button"
                accessibilityLabel={it.badge ? `${it.label} : ${it.badge}` : it.label}
                style={({ pressed }) => [styles.item, pressed && { backgroundColor: colors.surface }]}
              >
                <View style={styles.icon}>
                  <it.Icon size={22} color={colors.forest} strokeWidth={1.9} />
                </View>
                <T style={{ flex: 1, fontSize: 16.5, color: colors.night }} numberOfLines={1}>
                  {it.label}
                </T>
                {it.badge ? (
                  <View style={styles.badge}>
                    <T style={{ color: colors.night, fontSize: 12.5, fontWeight: "600" }}>{it.badge > 99 ? "99+" : it.badge}</T>
                  </View>
                ) : null}
                <ChevronRight size={20} color={colors.forest} strokeWidth={2.2} />
              </Pressable>
            ))}
            <Pressable
              onPress={() => {
                onClose();
                confirmLogout(signOut);
              }}
              accessibilityRole="button"
              style={({ pressed }) => [styles.item, pressed && { backgroundColor: colors.surface }]}
            >
              <View style={styles.icon}>
                <LogOut size={22} color={colors.danger} strokeWidth={1.9} />
              </View>
              <T style={{ flex: 1, fontSize: 16.5, color: colors.night }}>Se déconnecter</T>
            </Pressable>
          </ScrollView>
        </Animated.View>
        {/* Toucher l'ombre à droite ferme le menu. */}
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityRole="button" accessibilityLabel="Fermer le menu" />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  panel: { width: "86%", maxWidth: PANEL, backgroundColor: colors.canvas, borderTopRightRadius: 30, borderBottomRightRadius: 30, overflow: "hidden", shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 24, elevation: 12 },
  band: { backgroundColor: colors.forest, borderBottomRightRadius: 30, paddingHorizontal: 20, paddingBottom: 18, gap: 14 },
  lang: { flexDirection: "row", alignItems: "center", gap: 4, height: 38, paddingHorizontal: 14, borderRadius: 19, backgroundColor: colors.gold },
  me: { flexDirection: "row", alignItems: "center", gap: 14 },
  avatar: { width: 76, height: 76, borderRadius: 38, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  edit: { position: "absolute", right: -2, bottom: -2, width: 28, height: 28, borderRadius: 14, backgroundColor: colors.gold, borderWidth: 2, borderColor: colors.forest, alignItems: "center", justifyContent: "center" },
  switch: { flexDirection: "row", alignItems: "center", gap: 6, height: 38, paddingHorizontal: 16, borderRadius: 19, borderWidth: 1.5, borderColor: "rgba(255,255,255,0.7)" },
  item: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 62, borderRadius: 18, paddingHorizontal: 4 },
  icon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  badge: { minWidth: 26, height: 24, borderRadius: 12, paddingHorizontal: 7, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
});
