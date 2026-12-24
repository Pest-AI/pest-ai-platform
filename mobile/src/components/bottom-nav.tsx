import { usePathname, useRouter } from "expo-router";
import { CalendarDays, Camera, CloudUpload, House, Inbox, Map as MapIcon, MessageCircle, Plus, QrCode, Sprout, Users } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { T } from "@/components/ui";
import { useLayout } from "@/lib/layout";
import { useOutbox } from "@/lib/outbox";
import { useSession } from "@/lib/session";
import { colors, radius } from "@/theme";
import { ENROL_ROUTE } from "@/lib/routes";

const TABS = [
  { href: "/accueil", label: "Accueil", Icon: House },
  { href: "/parcelles", label: "Parcelles", Icon: MapIcon },
  { href: "/producteurs", label: "Producteurs", Icon: Users },
  { href: "/envois", label: "Envois", Icon: CloudUpload },
] as const;

/**
 * App producteur (lot 20A, maquette v2) : même barre sombre que l'agent. Accueil, Champs, photo
 * d'une plante malade au centre, Messages (réponses de l'agent), carte AgroID.
 */
const PRODUCER_TABS = [
  { href: "/accueil", label: "Accueil", Icon: House },
  { href: "/champs", label: "Mes champs", Icon: Sprout },
  { href: "/aide", label: "Messages", Icon: MessageCircle },
  { href: "/ma-carte", label: "Ma carte AgroID", Icon: QrCode },
] as const;

/**
 * App agent (lot 19, maquette v2) : barre sombre arrondie, 5 entrées. Accueil, Carte, « + »
 * (nouvelle visite), Agenda (lot 19E), Messages. Les producteurs s'ouvrent depuis l'accueil, les
 * envois par le nuage de l'accueil.
 */
const AGENT_TABS = [
  { href: "/accueil", label: "Accueil", Icon: House },
  { href: "/parcelles", label: "Carte", Icon: MapIcon },
  { href: "/agenda", label: "Agenda", Icon: CalendarDays },
  { href: "/demandes", label: "Messages des producteurs", Icon: Inbox },
] as const;

/** Écrans principaux : ils portent la navigation. Les fiches et formulaires s'ouvrent par-dessus. */
export const TAB_ROUTES: readonly string[] = [...new Set([...TABS.map((t) => t.href), ...AGENT_TABS.map((t) => t.href), ...PRODUCER_TABS.map((t) => t.href)])];
/** Parcours guidés (plein écran, avec leur propre barre d'étapes) : sans menu latéral. */
const FLOW_ROUTES = [ENROL_ROUTE, "/visites/nouvelle", "/diagnostic/nouveau", "/maladie", "/demande-aide", "/connexion", "/activer", "/espaces", "/scanner"];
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
  return { pathname, visible, railVisible, badge: problems || waiting, problems, personal: workspace === "personal" };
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
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const { pathname, visible, personal } = useNav();
  if (!visible || layout.rail) return null;
  if (!personal) return <AgentBar pathname={pathname} bottom={insets.bottom} />;
  return <ProducerBar pathname={pathname} bottom={insets.bottom} />;
}

/** Barre de l'app producteur (lot 20A). */
function ProducerBar({ pathname, bottom }: { pathname: string; bottom: number }) {
  const router = useRouter();
  const tab = (t: (typeof PRODUCER_TABS)[number]) => {
    const active = pathname === t.href;
    return (
      <Pressable
        key={t.href}
        onPress={() => !active && router.replace(t.href)}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        accessibilityLabel={t.label}
        style={styles.agentTab}
      >
        <t.Icon size={26} color={active ? colors.gold : "#A7B7C4"} strokeWidth={2} />
      </Pressable>
    );
  };
  return (
    <View style={[styles.agentWrap, { paddingBottom: Math.max(bottom, 12) }]}>
      <View style={styles.agentBar} accessibilityRole="tablist">
        {tab(PRODUCER_TABS[0])}
        {tab(PRODUCER_TABS[1])}
        <Pressable onPress={() => router.push("/maladie")} accessibilityRole="button" accessibilityLabel="Photo d'une plante malade" style={styles.agentTab}>
          <View style={styles.agentPlus}>
            <Camera size={26} color={colors.night} strokeWidth={2.2} />
          </View>
        </Pressable>
        {tab(PRODUCER_TABS[2])}
        {tab(PRODUCER_TABS[3])}
      </View>
    </View>
  );
}

/** Nombre de demandes d'aide à traiter : relu par l'écran des demandes et l'accueil (lot 19). */
let helpCount = 0;
const helpListeners = new Set<(n: number) => void>();
export function setHelpCount(n: number) {
  helpCount = n;
  helpListeners.forEach((l) => l(n));
}
function useHelpCount() {
  const [n, setN] = useState(helpCount);
  useEffect(() => {
    helpListeners.add(setN);
    return () => void helpListeners.delete(setN);
  }, []);
  return n;
}

/** Barre de l'app agent : pilule sombre, icônes seules (libellés pour les lecteurs d'écran). */
function AgentBar({ pathname, bottom }: { pathname: string; bottom: number }) {
  const router = useRouter();
  const help = useHelpCount();
  const tab = (t: (typeof AGENT_TABS)[number]) => {
    const active = pathname === t.href;
    const dot = t.href === "/demandes" && help > 0;
    return (
      <Pressable
        key={t.href}
        onPress={() => !active && router.replace(t.href)}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        accessibilityLabel={dot ? `${t.label}, ${help} à traiter` : t.label}
        style={styles.agentTab}
      >
        <t.Icon size={26} color={active ? colors.gold : "#A7B7C4"} strokeWidth={2} />
        {dot ? <View style={styles.agentDot} /> : null}
      </Pressable>
    );
  };
  return (
    <View style={[styles.agentWrap, { paddingBottom: Math.max(bottom, 12) }]}>
      <View style={styles.agentBar} accessibilityRole="tablist">
        {tab(AGENT_TABS[0])}
        {tab(AGENT_TABS[1])}
        <Pressable
          onPress={() => router.push(ENROL_ROUTE)}
          accessibilityRole="button"
          accessibilityLabel="Enrôler une parcelle"
          style={styles.agentTab}
        >
          <View style={styles.agentPlus}>
            <Plus size={28} color={colors.night} strokeWidth={2.6} />
          </View>
        </Pressable>
        {tab(AGENT_TABS[2])}
        {tab(AGENT_TABS[3])}
      </View>
    </View>
  );
}

/** Tablette et ordinateur : rail de navigation à gauche (libellés à côté sur ordinateur). */
export function NavRail() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const { pathname, railVisible, badge, problems, personal } = useNav();
  if (!railVisible || !layout.rail) return null;
  // Lot 20G : sur grand écran, le producteur a son propre menu (jamais celui de l'agent).
  const items: readonly { href: string; label: string; Icon: (typeof TABS)[number]["Icon"] }[] = personal ? PRODUCER_TABS : TABS;
  const cta = personal
    ? { href: "/maladie", label: "Photo d'une plante", Icon: Camera }
    : { href: ENROL_ROUTE, label: "Enrôler une parcelle", Icon: Plus };
  const current = tabOf(pathname);
  const wide = layout.railExpanded;
  return (
    <View style={[styles.rail, { width: wide ? 232 : 96, paddingTop: insets.top + 20 }]} accessibilityRole="tablist">
      <View style={[styles.brand, !wide && { justifyContent: "center" }]}>
        <View style={styles.logo}>
          <T style={{ color: colors.gold, fontWeight: "700", fontSize: 15 }}>P</T>
        </View>
        {wide ? (
          <T style={{ fontSize: 17, fontWeight: "700", color: colors.forest }}>
            PEST AI <T style={{ color: colors.leaf, fontSize: 17, fontWeight: "700" }}>Terrain</T>
          </T>
        ) : null}
      </View>
      <Pressable
        onPress={() => router.push(cta.href)}
        accessibilityRole="button"
        accessibilityLabel={cta.label}
        style={({ pressed }) => [styles.railCta, !wide && styles.railCtaCompact, pressed && { opacity: 0.9 }]}
      >
        <cta.Icon size={22} color={colors.forest} strokeWidth={2.6} />
        {wide ? <T style={{ color: colors.forest, fontWeight: "700", fontSize: 15 }}>{cta.label}</T> : null}
      </Pressable>
      <View style={{ gap: 4, marginTop: 8 }}>
        {items.map((t) => {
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
                pressed && !active && { backgroundColor: colors.subtle },
              ]}
            >
              <View>
                <t.Icon size={22} color={active ? colors.forest : colors.muted} strokeWidth={active ? 2.4 : 1.9} />
                {t.href === "/envois" && badge ? <Badge count={badge} danger={problems > 0} /> : null}
              </View>
              <T
                style={{
                  fontSize: wide ? 15 : 11,
                  color: active ? colors.forest : colors.muted,
                  fontWeight: active ? "700" : "400",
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
  agentWrap: { backgroundColor: colors.surface, paddingHorizontal: 12, paddingTop: 6 },
  agentBar: {
    height: 68,
    borderRadius: 24,
    backgroundColor: colors.night,
    flexDirection: "row",
    alignItems: "center",
  },
  agentTab: { flex: 1, height: 68, alignItems: "center", justifyContent: "center" },
  agentDot: {
    position: "absolute",
    top: 18,
    left: "56%",
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.gold,
    borderWidth: 2,
    borderColor: colors.night,
  },
  agentPlus: { width: 54, height: 54, borderRadius: 18, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  bar: {
    flexDirection: "row",
    alignItems: "flex-end",
    backgroundColor: colors.canvas,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 6,
    paddingHorizontal: 4,
  },
  tab: { flex: 1, alignItems: "center", justifyContent: "flex-end", gap: 2, minHeight: 56, paddingBottom: 2 },
  iconPill: { width: 56, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  iconPillActive: { backgroundColor: colors.brand50 },
  label: { fontSize: 11 },
  fab: {
    width: 58,
    height: 58,
    borderRadius: 20,
    marginTop: -24,
    backgroundColor: colors.gold,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 4,
    borderColor: colors.canvas,
    shadowColor: "#0F1F17",
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  badge: { position: "absolute", top: -4, right: -10, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, alignItems: "center", justifyContent: "center" },
  badgeText: { fontSize: 10, fontWeight: "700" },
  rail: { backgroundColor: colors.canvas, borderRightWidth: 1, borderRightColor: colors.line, paddingHorizontal: 12, gap: 12 },
  brand: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 6, marginBottom: 8 },
  logo: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.forest, alignItems: "center", justifyContent: "center" },
  railCta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.gold,
    paddingHorizontal: 16,
  },
  railCtaCompact: { justifyContent: "center", paddingHorizontal: 0, width: 56, alignSelf: "center" },
  railItem: { borderRadius: radius.md, alignItems: "center" },
  railItemWide: { flexDirection: "row", gap: 12, height: 48, paddingHorizontal: 14 },
  railItemCompact: { gap: 4, paddingVertical: 10 },
  railItemActive: { backgroundColor: colors.brand50 },
});
