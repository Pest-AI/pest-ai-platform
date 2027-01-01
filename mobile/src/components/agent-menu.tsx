/**
 * Menu de l'agent (les trois traits en haut de l'accueil) : son compte, ses organisations, son
 * mot de passe et son code PIN, ses listes de travail, l'aide et le support, la déconnexion.
 */
import { useRouter } from "expo-router";
import {
  Bell,
  Building2,
  CalendarDays,
  ChevronRight,
  CloudUpload,
  Inbox,
  KeyRound,
  LifeBuoy,
  Lock,
  LogOut,
  UserRound,
  X,
  CalendarCheck2,
  type LucideIcon,
} from "lucide-react-native";
import { Image, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { T, initialsOf } from "@/components/ui";
import { confirmLogout } from "@/lib/confirm";
import { roleLabel } from "@/lib/labels";
import { useSession } from "@/lib/session";
import { colors } from "@/theme";

type Item = { Icon: LucideIcon; label: string; hint?: string; go: string; badge?: number };

export function AgentMenu({ open, onClose, unread = 0, help = 0, waiting = 0 }: { open: boolean; onClose: () => void; unread?: number; help?: number; waiting?: number }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { me, workspace, signOut } = useSession();
  const membership = me?.memberships.find((m) => m.workspace === workspace);
  const orgs = me?.memberships.filter((m) => m.status === "active").length ?? 0;

  const groups: [string, Item[]][] = [
    [
      "Mon compte",
      [
        { Icon: UserRound, label: "Mon profil", hint: "Langue, coordonnées", go: "/profil" },
        { Icon: Building2, label: "Mes organisations", hint: orgs > 1 ? `${orgs} espaces · changer d'espace` : "Espace de travail, invitations", go: "/espaces" },
        { Icon: KeyRound, label: "Changer mon mot de passe", go: "/mot-de-passe" },
        { Icon: Lock, label: me?.has_pin ? "Mon code PIN" : "Choisir mon code PIN", hint: "Connexion rapide sur ce téléphone", go: "/code-pin" },
      ],
    ],
    [
      "Mon travail",
      [
        { Icon: Bell, label: "Notifications", go: "/notifications", badge: unread },
        { Icon: Inbox, label: "Demandes d'aide", hint: "Messages des producteurs", go: "/demandes", badge: help },
        { Icon: CloudUpload, label: "Envois", hint: "Saisies gardées sur le téléphone", go: "/envois", badge: waiting },
        { Icon: CalendarDays, label: "Mon agenda", go: "/agenda" },
        { Icon: CalendarCheck2, label: "Mon programme", hint: "Tâches de la campagne", go: "/programme" },
      ],
    ],
    ["Aide", [{ Icon: LifeBuoy, label: "Aide et support", hint: "Guides, contacter PEST AI", go: "/support" }]],
  ];

  const go = (path: string) => {
    onClose();
    router.push(path as never);
  };

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.root}>
        <View style={[styles.panel, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]} accessibilityViewIsModal>
          <View style={styles.head}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Image source={require("../../assets/brand/pest-ai-logo.png")} style={{ width: 120, height: 32 }} resizeMode="contain" accessibilityLabel="PEST AI" />
              <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Fermer le menu" hitSlop={10} style={styles.close}>
                <X size={20} color={colors.ink} />
              </Pressable>
            </View>
            <View style={styles.me}>
              <View style={styles.avatar}>
                <T style={{ color: colors.forest, fontSize: 18, fontWeight: "700" }}>{initialsOf(me?.first_name ?? "", me?.last_name ?? "")}</T>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T style={{ fontSize: 18, fontWeight: "600" }} numberOfLines={1}>
                  {`${me?.first_name ?? ""} ${me?.last_name ?? ""}`.trim() || "Mon compte"}
                </T>
                <T style={{ fontSize: 14, color: colors.muted }} numberOfLines={2}>
                  {[membership?.organization_name, membership ? roleLabel(membership.roles ?? []) : null].filter(Boolean).join(" · ")}
                </T>
              </View>
            </View>
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 12, gap: 18 }}>
            {groups.map(([title, items]) => (
              <View key={title} style={{ gap: 4 }}>
                <T style={styles.group}>{title}</T>
                {items.map((it) => (
                  <Pressable
                    key={it.label}
                    onPress={() => go(it.go)}
                    accessibilityRole="button"
                    accessibilityLabel={it.badge ? `${it.label} : ${it.badge}` : it.label}
                    style={({ pressed }) => [styles.item, pressed && { backgroundColor: colors.surface }]}
                  >
                    <View style={styles.icon}>
                      <it.Icon size={20} color={colors.forest} strokeWidth={2} />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <T style={{ fontSize: 16, fontWeight: "500" }} numberOfLines={1}>
                        {it.label}
                      </T>
                      {it.hint ? (
                        <T style={{ fontSize: 13, color: colors.muted }} numberOfLines={1}>
                          {it.hint}
                        </T>
                      ) : null}
                    </View>
                    {it.badge ? (
                      <View style={styles.badge}>
                        <T style={{ color: "#fff", fontSize: 12, fontWeight: "700" }}>{it.badge > 99 ? "99+" : it.badge}</T>
                      </View>
                    ) : (
                      <ChevronRight size={18} color={colors.lineStrong} />
                    )}
                  </Pressable>
                ))}
              </View>
            ))}
            <Pressable
              onPress={() => {
                onClose();
                confirmLogout(signOut);
              }}
              accessibilityRole="button"
              style={({ pressed }) => [styles.logout, pressed && { opacity: 0.85 }]}
            >
              <LogOut size={20} color={colors.danger} />
              <T style={{ color: colors.danger, fontSize: 16, fontWeight: "600" }}>Se déconnecter</T>
            </Pressable>
          </ScrollView>

        </View>
        {/* Toucher l'ombre à droite ferme le menu. */}
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Fermer le menu" />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: "row", backgroundColor: "rgba(17,24,20,0.45)" },
  panel: { width: "86%", maxWidth: 360, backgroundColor: colors.canvas, borderTopRightRadius: 28, borderBottomRightRadius: 28, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 24, elevation: 12 },
  head: { paddingHorizontal: 20, paddingBottom: 18, gap: 18, borderBottomWidth: 1, borderBottomColor: colors.line, marginBottom: 14 },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  me: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.brand50, borderRadius: 20, padding: 12 },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center" },
  group: { fontSize: 13, color: colors.muted, paddingHorizontal: 8, marginBottom: 2 },
  item: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 58, borderRadius: 16, paddingHorizontal: 8 },
  icon: { width: 40, height: 40, borderRadius: 13, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  badge: { minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 6, backgroundColor: colors.danger, alignItems: "center", justifyContent: "center" },
  logout: { marginHorizontal: 6, marginTop: 4, height: 52, borderRadius: 26, backgroundColor: colors.dangerBg, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
});
