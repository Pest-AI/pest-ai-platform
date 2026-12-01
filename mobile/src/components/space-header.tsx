import { useRouter } from "expo-router";
import type * as React from "react";
import { ChevronDown, LogOut } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar, T, initialsOf } from "@/components/ui";
import { confirmLogout } from "@/lib/confirm";
import { pageColumn, useLayout } from "@/lib/layout";
import { useSession } from "@/lib/session";
import { colors, radius } from "@/theme";

/** En-tête clair des écrans principaux : espace actif (changeable), compte, titre. */
export function SpaceHeader({ scopeName, title, subtitle, children }: { scopeName: string; title?: string; subtitle?: string; children?: React.ReactNode }) {
  const { me, signOut } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  return (
    <View style={[styles.top, { paddingTop: insets.top + (layout.rail ? 20 : 12) }]}>
      <View style={[pageColumn, { gap: 14, paddingHorizontal: layout.rail ? 24 : 16 }]}>
        <View style={styles.row}>
          <Pressable
            onPress={() => router.push("/espaces")}
            accessibilityRole="button"
            accessibilityLabel={`Espace ${scopeName}. Changer d'espace`}
            style={({ pressed }) => [styles.scope, pressed && { opacity: 0.8 }]}
          >
            <View style={styles.scopeDot} />
            <T style={styles.scopeName} numberOfLines={1}>
              {scopeName}
            </T>
            <ChevronDown size={16} color={colors.forest} />
          </Pressable>
          <Pressable
            onPress={() => confirmLogout(signOut)}
            accessibilityRole="button"
            accessibilityLabel="Mon compte : se déconnecter"
            style={({ pressed }) => [styles.me, pressed && { opacity: 0.8 }]}
          >
            <Avatar initials={initialsOf(me?.first_name ?? "", me?.last_name ?? "")} size={36} />
            <LogOut size={16} color={colors.muted} />
          </Pressable>
        </View>
        {title ? (
          <View>
            <T style={styles.title} accessibilityRole="header">
              {title}
            </T>
            {subtitle ? <T style={{ color: colors.muted, fontSize: 14, marginTop: 2 }}>{subtitle}</T> : null}
          </View>
        ) : null}
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { backgroundColor: colors.canvas, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: colors.line },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  scope: {
    flexShrink: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 999,
    backgroundColor: colors.brand50,
    paddingHorizontal: 14,
    height: 40,
  },
  scopeDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.leaf },
  scopeName: { color: colors.forest, fontSize: 15, fontWeight: "700", flexShrink: 1 },
  me: { flexDirection: "row", alignItems: "center", gap: 8, padding: 2, borderRadius: radius.md },
  title: { color: colors.ink, fontSize: 28, fontWeight: "700", letterSpacing: -0.3 },
});
