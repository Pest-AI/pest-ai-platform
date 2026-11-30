import { usePathname, useRouter } from "expo-router";
import { CloudUpload, House, Map as MapIcon, Plus, Users } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { T } from "@/components/ui";
import { useLayout } from "@/lib/layout";
import { useOutbox } from "@/lib/outbox";
import { useSession } from "@/lib/session";
import { colors, shadow } from "@/theme";

const TABS = [
  { href: "/accueil", label: "Accueil", Icon: House },
  { href: "/parcelles", label: "Parcelles", Icon: MapIcon },
  { href: "/producteurs", label: "Producteurs", Icon: Users },
  { href: "/envois", label: "Envois", Icon: CloudUpload },
] as const;

/** Écrans principaux : ils portent la navigation. Les fiches et formulaires s'ouvrent par-dessus. */
export const TAB_ROUTES: readonly string[] = TABS.map((t) => t.href);
/** Parcours guidés (plein écran, avec leur propre barre d'étapes) : sans menu latéral. */
const FLOW_ROUTES = ["/parcelles/nouvelle", "/visites/nouvelle", "/connexion", "/activer", "/espaces", "/scanner"];
/** Onglet d'un écran : la fiche d'une parcelle relève de « Parcelles »… */
const tabOf = (pathname: string) => TABS.find((t) => pathname === t.href || pathname.startsWith(`${t.href}/`))?.href ?? (pathname.startsWith("/cycles") || pathname.startsWith("/visites") ? "/parcelles" : "");

function useNav() {
  const pathname = usePathname();
  const { status, workspace } = useSession();
  const { ops } = useOutbox();
  const mine = ops.filter((o) => o.workspace === workspace);
  const waiting = mine.filter((o) => o.status === "pending").length;
  const problems = mine.filter((o) => o.status === "rejected" || o.status === "conflict").length;
  const signed = status === "signedIn" && Boolean(workspace);
  const visible = signed && TAB_ROUTES.includes(pathname);
  // Tablette et PC : le menu latéral reste sur les fiches ; masqué dans les parcours en étapes.
  const railVisible = signed && !FLOW_ROUTES.some((r) => pathname.startsWith(r));
  return { pathname, visible, railVisible, badge: problems || waiting, problems };
}

function Badge({ count, danger }: { count: number; danger: boolean }) {
  return (
    <View style={[styles.badge, { backgroundColor: danger ? colors.danger : colors.gold }]}>
      <T style={[styles.badgeText, { color: danger ? "#fff" : colors.night }]}>{count > 99 ? "99+" : count}</T>
    </View>
  );
}

/** Téléphone : barre d'onglets en bas, bouton central « Enrôler ». */
export function BottomNav() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const { pathname, visible, badge, problems } = useNav();
  if (!visible || layout.rail) return null;

  const tab = (t: (typeof TABS)[number]) => {
    const active = pathname === t.href;
    return (
      <Pressable
        key={t.href}
        onPress={() => !active && router.replace(t.href)}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        accessibilityLabel={t.href === "/envois" && badge ? `${t.label}, ${badge} à voir` : t.label}
        style={styles.tab}
      >
        <View style={[styles.indicator, active && styles.indicatorOn]} />
        <View style={styles.iconPill}>
          <t.Icon size={23} color={active ? colors.forest : "#8A978F"} strokeWidth={active ? 2.4 : 1.9} />
          {t.href === "/envois" && badge ? <Badge count={badge} danger={problems > 0} /> : null}
        </View>
        <T style={[styles.label, { color: active ? colors.forest : colors.muted, fontWeight: active ? "700" : "600" }]}>{t.label}</T>
      </Pressable>
    );
  };

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]} accessibilityRole="tablist">
      {tab(TABS[0])}
      {tab(TABS[1])}
      <Pressable onPress={() => router.push("/parcelles/nouvelle")} accessibilityRole="button" accessibilityLabel="Enrôler une parcelle" style={styles.tab}>
        <View style={styles.fab}>
          <Plus size={30} color={colors.deep} strokeWidth={2.8} />
        </View>
        <T style={[styles.label, { color: colors.forest, fontWeight: "700" }]}>Enrôler</T>
      </Pressable>
      {tab(TABS[2])}
      {tab(TABS[3])}
    </View>
  );
}

/** Tablette et ordinateur : rail de navigation à gauche (libellés à côté sur ordinateur). */
export function NavRail() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const { pathname, railVisible, badge, problems } = useNav();
  if (!railVisible || !layout.rail) return null;
  const current = tabOf(pathname);
  const wide = layout.railExpanded;
  return (
    <View style={[styles.rail, { width: wide ? 232 : 96, paddingTop: insets.top + 20 }]} accessibilityRole="tablist">
      <View style={[styles.brand, !wide && { justifyContent: "center" }]}>
        <View style={styles.logo}>
          <T style={{ color: colors.deep, fontWeight: "800", fontSize: 17 }}>P</T>
        </View>
        {wide ? (
          <View>
            <T style={{ fontSize: 17, fontWeight: "800", color: "#fff", letterSpacing: 0.2 }}>PEST AI</T>
            <T style={{ fontSize: 12, fontWeight: "600", color: colors.gold }}>Terrain</T>
          </View>
        ) : null}
      </View>
      <Pressable
        onPress={() => router.push("/parcelles/nouvelle")}
        accessibilityRole="button"
        accessibilityLabel="Enrôler une parcelle"
        style={({ pressed }) => [styles.railCta, !wide && styles.railCtaCompact, pressed && { opacity: 0.9 }]}
      >
        <Plus size={22} color={colors.deep} strokeWidth={2.8} />
        {wide ? <T style={{ color: colors.deep, fontWeight: "700", fontSize: 15 }}>Enrôler une parcelle</T> : null}
      </Pressable>
      <View style={{ gap: 4, marginTop: 8 }}>
        {TABS.map((t) => {
          const active = current === t.href;
          return (
            <Pressable
              key={t.href}
              onPress={() => pathname !== t.href && router.replace(t.href)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={t.href === "/envois" && badge ? `${t.label}, ${badge} à voir` : t.label}
              style={({ pressed }) => [
                styles.railItem,
                wide ? styles.railItemWide : styles.railItemCompact,
                active && styles.railItemActive,
                pressed && !active && { backgroundColor: "rgba(255,255,255,0.06)" },
              ]}
            >
              <View>
                <t.Icon size={22} color={active ? colors.gold : "rgba(255,255,255,0.7)"} strokeWidth={active ? 2.4 : 1.9} />
                {t.href === "/envois" && badge ? <Badge count={badge} danger={problems > 0} /> : null}
              </View>
              <T
                style={{
                  fontSize: wide ? 15 : 11,
                  color: active ? "#fff" : "rgba(255,255,255,0.72)",
                  fontWeight: active ? "700" : "600",
                }}
              >
                {t.label}
              </T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "flex-end",
    backgroundColor: colors.canvas,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 4,
    paddingHorizontal: 6,
    ...shadow.float,
  },
  tab: { flex: 1, alignItems: "center", justifyContent: "flex-end", gap: 2, minHeight: 60, paddingBottom: 2 },
  indicator: { width: 22, height: 3, borderRadius: 2, marginBottom: 6, backgroundColor: "transparent" },
  indicatorOn: { backgroundColor: colors.gold },
  iconPill: { height: 26, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 11.5 },
  fab: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginTop: -30,
    marginBottom: 2,
    backgroundColor: colors.gold,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 5,
    borderColor: colors.canvas,
    ...shadow.float,
  },
  badge: { position: "absolute", top: -6, right: -12, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, alignItems: "center", justifyContent: "center" },
  badgeText: { fontSize: 10, fontWeight: "700" },
  rail: { backgroundColor: colors.deep, paddingHorizontal: 14, gap: 12 },
  brand: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 6, marginBottom: 12 },
  logo: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  railCta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 52,
    borderRadius: 16,
    backgroundColor: colors.gold,
    paddingHorizontal: 16,
  },
  railCtaCompact: { justifyContent: "center", paddingHorizontal: 0, width: 56, alignSelf: "center" },
  railItem: { borderRadius: 14, alignItems: "center" },
  railItemWide: { flexDirection: "row", gap: 14, height: 50, paddingHorizontal: 14 },
  railItemCompact: { gap: 4, paddingVertical: 10 },
  railItemActive: { backgroundColor: "rgba(255,255,255,0.1)" },
});
