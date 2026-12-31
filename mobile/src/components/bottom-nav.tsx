import { usePathname, useRouter } from "expo-router";
import {
  CalendarDays,
  Camera,
  ChevronRight,
  ClipboardCheck,
  CloudUpload,
  Footprints,
  House,
  Inbox,
  ListChecks,
  Map as MapIcon,
  MessageCircle,
  Plus,
  QrCode,
  ScanLine,
  Sprout,
  UserCheck,
  Scale,
  UserPlus,
  Users,
  X,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { T } from "@/components/ui";
import { api } from "@/lib/client";
import { useLayout } from "@/lib/layout";
import { cachedGet } from "@/lib/offline-cache";
import { useOutbox } from "@/lib/outbox";
import { useSession } from "@/lib/session";
import type { WorkspaceContext } from "@/lib/types";
import { colors, radius } from "@/theme";
import { ENROL_ROUTE, visitRoute } from "@/lib/routes";

/** Menu de la tablette et de l'ordinateur (agent) : mêmes entrées que la barre du téléphone. */
const TABS = [
  { href: "/accueil", label: "Ma tournée", Icon: ListChecks },
  { href: "/parcelles", label: "Carte", Icon: MapIcon },
  { href: "/producteurs", label: "Producteurs", Icon: Users },
  { href: "/envois", label: "Envois", Icon: CloudUpload },
  { href: "/agenda", label: "Agenda", Icon: CalendarDays },
  { href: "/demandes", label: "Demandes d'aide", Icon: Inbox },
] as const;

/**
 * App producteur (lot 20A, maquette v2) : Accueil, Champs, photo d'une plante malade au centre,
 * Messages (réponses de l'agent), carte AgroID. Icônes seules : le producteur lit parfois peu.
 */
const PRODUCER_TABS = [
  { href: "/accueil", label: "Accueil", Icon: House },
  { href: "/champs", label: "Mes champs", Icon: Sprout },
  { href: "/aide", label: "Messages", Icon: MessageCircle },
  { href: "/ma-carte", label: "Ma carte AgroID", Icon: QrCode },
] as const;

/**
 * App agent (V2 « terrain d'abord », 2027) : barre blanche à libellés. Ma tournée, Carte, « + »
 * (menu Nouveau), Producteurs, Envois. L'agenda et les demandes d'aide s'ouvrent depuis l'accueil.
 */
const AGENT_TABS = [
  { href: "/accueil", label: "Tournée", Icon: ListChecks },
  { href: "/parcelles", label: "Carte", Icon: MapIcon },
  { href: "/producteurs", label: "Producteurs", Icon: Users },
  { href: "/envois", label: "Envois", Icon: CloudUpload },
] as const;

/** Écrans principaux : ils portent la navigation. Les fiches et formulaires s'ouvrent par-dessus. */
export const TAB_ROUTES: readonly string[] = [...new Set([...TABS.map((t) => t.href), ...AGENT_TABS.map((t) => t.href), ...PRODUCER_TABS.map((t) => t.href)])];
/** Parcours guidés (plein écran, avec leur propre barre d'étapes) : sans menu latéral. */
const FLOW_ROUTES = [ENROL_ROUTE, "/visites/nouvelle", "/pesee", "/diagnostic/nouveau", "/maladie", "/demande-aide", "/connexion", "/activer", "/espaces", "/scanner"];
/** Onglet d'un écran : la fiche d'une parcelle relève de « Parcelles »… */
const tabOf = (pathname: string) => (TABS as readonly { href: string }[]).find((t) => pathname === t.href || pathname.startsWith(`${t.href}/`))?.href ?? (pathname.startsWith("/cycles") || pathname.startsWith("/visites") ? "/parcelles" : "");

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

export function Badge({ count, danger }: { count: number; danger: boolean }) {
  return (
    <View style={[styles.badge, { backgroundColor: danger ? colors.danger : colors.gold }]}>
      <T style={[styles.badgeText, { color: danger ? "#fff" : colors.night }]}>{count > 99 ? "99+" : count}</T>
    </View>
  );
}

/** Téléphone : barre d'onglets en bas, bouton central « + ». */
export function BottomNav() {
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const { pathname, visible, personal, badge, problems } = useNav();
  if (!visible || layout.rail) return null;
  if (!personal) return <AgentBar pathname={pathname} bottom={insets.bottom} badge={badge} danger={problems > 0} />;
  return <ProducerBar pathname={pathname} bottom={insets.bottom} />;
}

/** Barre de l'app producteur (lot 20A) : blanche, icônes seules, photo d'une plante au centre. */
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
        style={styles.tab}
      >
        <View style={[styles.pill, active && styles.pillOn]}>
          <t.Icon size={26} color={active ? colors.forest : NAV_IDLE} strokeWidth={active ? 2.4 : 2} />
        </View>
      </Pressable>
    );
  };
  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(bottom, 10) }]}>
      <View style={styles.bar} accessibilityRole="tablist">
        {tab(PRODUCER_TABS[0])}
        {tab(PRODUCER_TABS[1])}
        <View style={styles.tab}>
          <Pressable onPress={() => router.push("/maladie")} accessibilityRole="button" accessibilityLabel="Photo d'une plante malade" style={styles.fab}>
            <Camera size={28} color="#fff" strokeWidth={2.2} />
          </Pressable>
        </View>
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
export function useHelpCount() {
  const [n, setN] = useState(helpCount);
  useEffect(() => {
    helpListeners.add(setN);
    return () => void helpListeners.delete(setN);
  }, []);
  return n;
}

/** Barre de l'app agent (V2) : blanche, icônes et libellés, « + » au centre, envois comptés. */
function AgentBar({ pathname, bottom, badge, danger }: { pathname: string; bottom: number; badge: number; danger: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const tab = (t: (typeof AGENT_TABS)[number]) => {
    const active = pathname === t.href;
    const count = t.href === "/envois" ? badge : 0;
    return (
      <Pressable
        key={t.href}
        onPress={() => !active && router.replace(t.href)}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        accessibilityLabel={count ? `${t.label}, ${count} à voir` : t.label}
        style={styles.tab}
      >
        <View style={[styles.pill, active && styles.pillOn]}>
          <t.Icon size={24} color={active ? colors.forest : NAV_IDLE} strokeWidth={active ? 2.4 : 2} />
          {count ? <Badge count={count} danger={danger} /> : null}
        </View>
        <T style={[styles.label, { color: active ? colors.forest : NAV_IDLE, fontWeight: active ? "600" : "500" }]} numberOfLines={1}>
          {t.label}
        </T>
      </Pressable>
    );
  };
  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(bottom, 10) }]}>
      <View style={styles.bar} accessibilityRole="tablist">
        {tab(AGENT_TABS[0])}
        {tab(AGENT_TABS[1])}
        <View style={styles.tab}>
          <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel="Nouveau : visite, enrôlement, diagnostic" style={styles.fab}>
            <Plus size={30} color="#fff" strokeWidth={2.6} />
          </Pressable>
        </View>
        {tab(AGENT_TABS[2])}
        {tab(AGENT_TABS[3])}
      </View>
      <NewSheet open={open} onClose={() => setOpen(false)} />
    </View>
  );
}

type Choice = { key: string; Icon: typeof Plus; label: string; hint: string; go: () => void; need?: string[] };

/**
 * Menu « Nouveau » (V2) : une seule entrée pour tout ce que l'agent crée sur le terrain. Les choix
 * suivent les droits de l'agent dans l'espace (relus depuis la copie hors ligne de l'espace).
 */
export function NewSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { workspace } = useSession();
  const [perms, setPerms] = useState<string[] | null>(null);
  useEffect(() => {
    if (!open || !workspace) return;
    void cachedGet<WorkspaceContext>(api, "/api/v1/workspace/", { workspace })
      .then((r) => setPerms(r.data.permissions))
      .catch(() => setPerms(null));
  }, [open, workspace]);
  const go = (href: Parameters<typeof router.push>[0]) => () => {
    onClose();
    router.push(href);
  };
  const main: Choice[] = [
    { key: "visit", Icon: ClipboardCheck, label: "Nouvelle visite", hint: "Choisir la parcelle, puis remplir la fiche", go: go(visitRoute()), need: ["visits.create"] },
    { key: "prod", Icon: UserPlus, label: "Enrôler un producteur", hint: "Identité, accord, carte QR", go: go("/producteurs/nouveau"), need: ["producers.create"] },
    { key: "parc", Icon: Footprints, label: "Enrôler une parcelle", hint: "Faire le tour du champ au GPS", go: go(ENROL_ROUTE), need: ["parcels.create"] },
    { key: "diag", Icon: Camera, label: "Diagnostic photo", hint: "Photographier une feuille malade", go: go("/diagnostic/nouveau"), need: ["diagnostics.request"] },
  ];
  const more: Choice[] = [
    { key: "scan", Icon: ScanLine, label: "Scanner", hint: "", go: go("/scanner"), need: ["parcels.view"] },
    { key: "reen", Icon: UserCheck, label: "Ré-enrôlement", hint: "", go: go("/reenrolement"), need: ["producers.create"] },
    { key: "iti", Icon: ListChecks, label: "Itinéraires", hint: "", go: go("/itineraire"), need: ["crop_cycles.manage"] },
    { key: "pes", Icon: Scale, label: "Pesée", hint: "", go: go("/pesee"), need: ["crop_cycles.manage"] },
  ];
  const allowed = (c: Choice) => !perms || !c.need || c.need.some((n) => perms.includes(n));
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.dim} onPress={onClose} accessibilityRole="button" accessibilityLabel="Fermer le menu" />
      <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]} accessibilityViewIsModal>
        <View style={styles.handle} />
        <T style={styles.sheetTitle} accessibilityRole="header">
          Que voulez-vous faire ?
        </T>
        <ScrollView contentContainerStyle={{ gap: 10 }} bounces={false}>
          {main.filter(allowed).map((c, i) => (
            <Pressable
              key={c.key}
              onPress={c.go}
              accessibilityRole="button"
              accessibilityLabel={`${c.label}. ${c.hint}`}
              style={({ pressed }) => [styles.choice, i === 0 && styles.choiceFirst, pressed && { opacity: 0.85 }]}
            >
              <View style={[styles.choiceIcon, i === 0 && { backgroundColor: colors.forest }]}>
                <c.Icon size={24} color={i === 0 ? "#fff" : colors.forest} strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T style={{ fontSize: 16, fontWeight: "600" }}>{c.label}</T>
                <T style={{ fontSize: 13, color: colors.muted }}>{c.hint}</T>
              </View>
              <ChevronRight size={20} color={NAV_IDLE} />
            </Pressable>
          ))}
          <View style={styles.moreRow}>
            {more.filter(allowed).map((c) => (
              <Pressable key={c.key} onPress={c.go} accessibilityRole="button" style={({ pressed }) => [styles.more, pressed && { opacity: 0.85 }]}>
                <c.Icon size={18} color={colors.forest} strokeWidth={2.2} />
                <T style={{ fontSize: 14, fontWeight: "600", color: colors.forest }}>{c.label}</T>
              </Pressable>
            ))}
          </View>
        </ScrollView>
        <Pressable onPress={onClose} accessibilityRole="button" style={({ pressed }) => [styles.close, pressed && { opacity: 0.9 }]}>
          <X size={20} color="#fff" strokeWidth={2.4} />
          <T style={{ color: "#fff", fontSize: 16, fontWeight: "600" }}>Fermer</T>
        </Pressable>
      </View>
    </Modal>
  );
}

/** Tablette et ordinateur : rail de navigation à gauche (libellés à côté sur ordinateur). */
export function NavRail() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const { pathname, railVisible, badge, problems, personal } = useNav();
  if (!railVisible || !layout.rail) return null;
  // Lot 20G : sur grand écran, le producteur a son propre menu (jamais celui de l'agent).
  const items: readonly { href: string; label: string; Icon: (typeof TABS)[number]["Icon"] }[] = personal ? PRODUCER_TABS : TABS;
  const cta = personal ? { href: "/maladie", label: "Photo d'une plante", Icon: Camera } : { href: "", label: "Nouveau", Icon: Plus };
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
        onPress={() => (cta.href ? router.push(cta.href) : setOpen(true))}
        accessibilityRole="button"
        accessibilityLabel={cta.label}
        style={({ pressed }) => [styles.railCta, !wide && styles.railCtaCompact, pressed && { opacity: 0.9 }]}
      >
        <cta.Icon size={22} color="#fff" strokeWidth={2.6} />
        {wide ? <T style={{ color: "#fff", fontWeight: "600", fontSize: 15 }}>{cta.label}</T> : null}
      </Pressable>
      <NewSheet open={open} onClose={() => setOpen(false)} />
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

/** Icônes et libellés au repos : gris-vert assez soutenu pour le soleil (contraste ≥ 4,5:1). */
const NAV_IDLE = "#5F6C58";

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.canvas, borderTopWidth: 1, borderTopColor: colors.line, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 6 },
  bar: { height: 66, flexDirection: "row", alignItems: "center" },
  tab: { flex: 1, minHeight: 60, alignItems: "center", justifyContent: "center", gap: 3 },
  pill: { width: 56, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  pillOn: { backgroundColor: colors.brand50 },
  label: { fontSize: 12 },
  fab: {
    width: 64,
    height: 64,
    borderRadius: 32,
    marginTop: -30,
    backgroundColor: colors.forest,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 5,
    borderColor: colors.canvas,
    shadowColor: colors.forest,
    shadowOpacity: 0.35,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  badge: { position: "absolute", top: -4, right: 6, minWidth: 19, height: 19, borderRadius: 10, paddingHorizontal: 4, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: colors.canvas },
  badgeText: { fontSize: 10, fontWeight: "700" },
  dim: { flex: 1, backgroundColor: "rgba(12,20,8,0.55)" },
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, maxHeight: "88%", backgroundColor: colors.canvas, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 20, paddingTop: 12, gap: 12 },
  handle: { width: 44, height: 5, borderRadius: 3, backgroundColor: colors.line, alignSelf: "center" },
  sheetTitle: { fontSize: 20, fontWeight: "600" },
  choice: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 72, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, backgroundColor: colors.canvas },
  choiceFirst: { backgroundColor: colors.brand50, borderColor: colors.lime },
  choiceIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  moreRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingTop: 2 },
  more: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.line },
  close: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 56, borderRadius: 18, backgroundColor: colors.night },
  rail: { backgroundColor: colors.canvas, borderRightWidth: 1, borderRightColor: colors.line, paddingHorizontal: 12, gap: 12 },
  brand: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 6, marginBottom: 8 },
  logo: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.forest, alignItems: "center", justifyContent: "center" },
  railCta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.forest,
    paddingHorizontal: 16,
  },
  railCtaCompact: { justifyContent: "center", paddingHorizontal: 0, width: 56, alignSelf: "center" },
  railItem: { borderRadius: radius.md, alignItems: "center" },
  railItemWide: { flexDirection: "row", gap: 12, height: 48, paddingHorizontal: 14 },
  railItemCompact: { gap: 4, paddingVertical: 10 },
  railItemActive: { backgroundColor: colors.brand50 },
});
