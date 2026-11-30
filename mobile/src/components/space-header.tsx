import { useRouter } from "expo-router";
import type * as React from "react";
import { ChevronDown } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar, T, initialsOf } from "@/components/ui";
import { confirmLogout } from "@/lib/confirm";
import { pageColumn, useLayout } from "@/lib/layout";
import { useSession } from "@/lib/session";
import { colors } from "@/theme";

/**
 * En-tête des écrans principaux : espace actif (changeable), compte, puis une ligne de
 * contexte discrète et un grand titre. Clair et sobre ; `dark`/`overlap` sont gardés pour
 * compatibilité et ignorés.
 */
export function SpaceHeader({
  scopeName,
  title,
  subtitle,
  children,
  dark = false,
  overlap = 0,
}: {
  scopeName: string;
  title?: string;
  subtitle?: string;
  children?: React.ReactNode;
  dark?: boolean;
  overlap?: number;
}) {
  const { me, signOut } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  void dark;
  void overlap;
  return (
    <View style={[styles.light, { paddingTop: insets.top + (layout.rail ? 22 : 12), paddingBottom: 6 }]}>
      <View style={[pageColumn, { gap: 14, paddingHorizontal: layout.rail ? 24 : 20 }]}>
        <View style={styles.row}>
          <Pressable
            onPress={() => router.push("/espaces")}
            accessibilityRole="button"
            accessibilityLabel={`Espace ${scopeName}. Changer d'espace`}
            style={({ pressed }) => [styles.scope, pressed && { opacity: 0.8 }]}
          >
            <View style={styles.scopeMark}>
              <T style={{ color: "#fff", fontSize: 10, fontWeight: "600" }}>{scopeName.slice(0, 2).toUpperCase()}</T>
            </View>
            <T style={styles.scopeName} numberOfLines={1}>
              {scopeName}
            </T>
            <ChevronDown size={14} color={colors.muted} strokeWidth={2.4} />
          </Pressable>
          <Pressable
            onPress={() => confirmLogout(signOut)}
            accessibilityRole="button"
            accessibilityLabel="Mon compte : se déconnecter"
            hitSlop={6}
            style={({ pressed }) => [pressed && { opacity: 0.8 }]}
          >
            <Avatar initials={initialsOf(me?.first_name ?? "", me?.last_name ?? "")} size={36} />
          </Pressable>
        </View>
        {title ? (
          <View style={{ gap: 2 }}>
            {subtitle ? <T style={{ color: colors.muted, fontSize: 13.5 }}>{subtitle}</T> : null}
            <T style={styles.title} accessibilityRole="header">
              {title}
            </T>
          </View>
        ) : null}
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  light: { backgroundColor: colors.surface },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  scope: {
    flexShrink: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 999,
    paddingLeft: 5,
    paddingRight: 12,
    height: 36,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.line,
  },
  scopeMark: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.forest, alignItems: "center", justifyContent: "center" },
  scopeName: { fontSize: 14, fontWeight: "500", flexShrink: 1 },
  title: { fontSize: 32, lineHeight: 38, fontWeight: "600", letterSpacing: -1 },
});
