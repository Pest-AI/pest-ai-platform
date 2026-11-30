import { useRouter } from "expo-router";
import type * as React from "react";
import { ChevronDown } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, Path, Pattern, Rect } from "react-native-svg";

import { Avatar, T, initialsOf } from "@/components/ui";
import { confirmLogout } from "@/lib/confirm";
import { pageColumn, useLayout } from "@/lib/layout";
import { useSession } from "@/lib/session";
import { colors } from "@/theme";

/** Trame de sillons et contour de champ : le motif de la marque, discret. */
export function FieldPattern({ opacity = 1 }: { opacity?: number }) {
  return (
    <View style={[StyleSheet.absoluteFill, { opacity }]} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id="sillons" width={14} height={14} patternUnits="userSpaceOnUse" patternTransform="rotate(-32)">
            <Rect width={14} height={1.2} fill="rgba(255,255,255,0.05)" />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#sillons)" />
      </Svg>
      <Svg width={260} height={220} viewBox="0 0 260 220" style={{ position: "absolute", right: -50, top: -30 }}>
        <Path d="M40 60 L190 22 L236 150 L96 196 Z" fill="rgba(232,170,23,0.07)" stroke="rgba(232,170,23,0.35)" strokeWidth={1.5} strokeLinejoin="round" />
        <Path d="M74 78 L178 52 L210 140 L110 172 Z" fill="none" stroke="rgba(232,170,23,0.18)" strokeWidth={1} strokeDasharray="4 6" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

/**
 * En-tête des écrans principaux : espace actif (changeable), compte, titre.
 * `dark` : en-tête forêt de l'accueil, avec le motif de la marque ; le contenu suivant peut
 * le chevaucher (`overlap`).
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
  const fg = dark ? "#fff" : colors.ink;
  return (
    <View
      style={[
        dark ? styles.dark : styles.light,
        { paddingTop: insets.top + (layout.rail ? 22 : 14), paddingBottom: (dark ? 26 : 16) + overlap },
        dark && layout.rail && { marginHorizontal: 24, marginTop: 16, borderRadius: 28, paddingTop: 22 },
      ]}
    >
      {dark ? <FieldPattern /> : null}
      <View style={[pageColumn, { gap: 18, paddingHorizontal: layout.rail ? 24 : 18 }]}>
        <View style={styles.row}>
          <Pressable
            onPress={() => router.push("/espaces")}
            accessibilityRole="button"
            accessibilityLabel={`Espace ${scopeName}. Changer d'espace`}
            style={({ pressed }) => [styles.scope, dark ? styles.scopeDark : styles.scopeLight, pressed && { opacity: 0.8 }]}
          >
            <View style={styles.scopeDot} />
            <T style={[styles.scopeName, { color: dark ? "#fff" : colors.forest }]} numberOfLines={1}>
              {scopeName}
            </T>
            <ChevronDown size={16} color={dark ? colors.gold : colors.forest} />
          </Pressable>
          <Pressable
            onPress={() => confirmLogout(signOut)}
            accessibilityRole="button"
            accessibilityLabel="Mon compte : se déconnecter"
            hitSlop={6}
            style={({ pressed }) => [styles.me, dark && styles.meDark, pressed && { opacity: 0.8 }]}
          >
            <Avatar initials={initialsOf(me?.first_name ?? "", me?.last_name ?? "")} size={38} dark={dark} />
          </Pressable>
        </View>
        {title ? (
          <View style={{ gap: 4 }}>
            <T style={[styles.title, { color: fg }, dark && { fontSize: 32 }]} accessibilityRole="header">
              {title}
            </T>
            {subtitle ? <T style={{ color: dark ? colors.onDarkMuted : colors.muted, fontSize: 15, fontWeight: "600" }}>{subtitle}</T> : null}
          </View>
        ) : null}
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  light: { backgroundColor: colors.surface },
  dark: { backgroundColor: colors.deep, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  scope: { flexShrink: 1, flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 999, paddingHorizontal: 14, height: 40 },
  scopeLight: { backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.line },
  scopeDark: { backgroundColor: "rgba(255,255,255,0.1)", borderWidth: 1, borderColor: "rgba(255,255,255,0.14)" },
  scopeDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#5FD068" },
  scopeName: { fontSize: 15, fontWeight: "700", flexShrink: 1 },
  me: { borderRadius: 22, padding: 2 },
  meDark: { borderWidth: 1.5, borderColor: colors.gold },
  title: { fontSize: 30, fontWeight: "800", letterSpacing: -0.6 },
});
