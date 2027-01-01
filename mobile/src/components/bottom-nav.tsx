import { usePathname, useRouter } from "expo-router";
import {
  CalendarDays,
  CloudUpload,
  House,
  LayoutGrid,
  Inbox,
  ListChecks,
  Map as MapIcon,
  MessageCircle,
  Plus,
  QrCode,
  Sprout,
  Users,
  X,
} from "lucide-react-native";
import type * as React from "react";
import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FieldArt, ShortcutArt, StepArt } from "@/components/home-art";
import { pinPath } from "@/components/launch-splash";
import { T } from "@/components/ui";
import { api } from "@/lib/client";
import { cachedGet } from "@/lib/offline-cache";
import { useOutbox } from "@/lib/outbox";
import { useSession } from "@/lib/session";
import type { WorkspaceContext } from "@/lib/types";
import type { Eligibility } from "@/lib/eligibility";
import { diagnosticState } from "@/lib/producer-services";
import { colors, radius, shadow } from "@/theme";
import { ENROL_ROUTE, visitRoute } from "@/lib/routes";
import { ModalFrame } from "@/components/app-frame";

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
  { href: "/accueil", label: "Accueil", short: "Accueil", Icon: House },
  { href: "/champs", label: "Mes champs", short: "Champs", Icon: Sprout },
  { href: "/aide", label: "Messages", short: "Messages", Icon: MessageCircle },
  { href: "/ma-carte", label: "Ma carte AgroID", short: "Ma carte", Icon: QrCode },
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
  return { pathname, visible, badge: problems || waiting, problems, personal: workspace === "personal" };
}

export function Badge({ count, danger }: { count: number; danger: boolean }) {
  return (
    <View style={[styles.badge, { backgroundColor: danger ? colors.danger : colors.gold }]}>
      <T style={[styles.badgeText, { color: danger ? "#fff" : colors.night }]}>{count > 99 ? "99+" : count}</T>
    </View>
  );
}

/** Barre d'onglets en bas, bouton central « + » (sur tous les appareils, dans le cadre de l'app). */
export function BottomNav() {
  const insets = useSafeAreaInsets();
  const { pathname, visible, personal, badge, problems } = useNav();
  if (!visible) return null;
  if (!personal) return <AgentBar pathname={pathname} bottom={insets.bottom} badge={badge} danger={problems > 0} />;
  return <ProducerBar pathname={pathname} bottom={insets.bottom} />;
}

/** Barre de l'app producteur (2027, même dessin que celle de l'agent) : menu « Services » au centre. */
function ProducerBar({ pathname, bottom }: { pathname: string; bottom: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(bottom, 10) }]}>
      <View style={styles.bar} accessibilityRole="tablist">
        {PRODUCER_TABS.slice(0, 2).map((t) => (
          <NavTab key={t.href} label={t.short} a11y={t.label} Icon={t.Icon} active={pathname === t.href} onPress={() => router.replace(t.href)} />
        ))}
        <CenterButton label="Services" a11y="Mes services : diagnostic, conseils, aide, travaux" Icon={LayoutGrid} onPress={() => setOpen(true)} />
        {PRODUCER_TABS.slice(2).map((t) => (
          <NavTab key={t.href} label={t.short} a11y={t.label} Icon={t.Icon} active={pathname === t.href} onPress={() => router.replace(t.href)} />
        ))}
      </View>
      <ProducerSheet open={open} onClose={() => setOpen(false)} />
    </View>
  );
}

/** Un onglet de la barre verte : icône et libellé blancs, or quand il est ouvert. */
function NavTab({
  label,
  a11y,
  Icon,
  active,
  onPress,
  count = 0,
  danger = false,
}: {
  label: string;
  a11y: string;
  Icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  active: boolean;
  onPress: () => void;
  count?: number;
  danger?: boolean;
}) {
  const color = active ? colors.gold : NAV_IDLE;
  return (
    <Pressable
      onPress={() => !active && onPress()}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={count ? `${a11y}, ${count} à voir` : a11y}
      style={({ pressed }) => [styles.tab, pressed && { opacity: 0.75 }]}
    >
      <View style={styles.pill}>
        <Icon size={26} color={color} strokeWidth={active ? 2.3 : 1.8} />
        {count ? <Badge count={count} danger={danger} /> : null}
      </View>
      <T style={[styles.label, { color, fontWeight: active ? "600" : "400" }]} numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
}

/** Bouton central (2027) : le « P » de PEST AI en or, qui dépasse de la barre, et son libellé. */
function CenterButton({
  label,
  a11y,
  Icon,
  onPress,
}: {
  label: string;
  a11y: string;
  Icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  onPress: () => void;
}) {
  return (
    <View style={styles.tab}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y} style={({ pressed }) => [styles.fab, pressed && { transform: [{ scale: 0.95 }] }]}>
        {/* Ombre dessinée dans la même forme (une ombre de vue ferait un carré sur le web). */}
        <Svg width={FAB} height={FAB * 1.06} viewBox="0 0 100 106" style={{ position: "absolute", top: 0, left: 0 }}>
          <Path d={pinPath(50, 55, 96)} fill="#000000" fillOpacity={0.22} />
          <Path d={pinPath(50, 49, 98)} fill={colors.gold} />
        </Svg>
        <View style={{ position: "relative" }}>
          <Icon size={30} color={colors.forest} strokeWidth={2.4} />
        </View>
      </Pressable>
      <T style={[styles.label, { color: NAV_IDLE }]} numberOfLines={1}>
        {label}
      </T>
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

/** Barre de l'app agent (2027) : verte, icônes et libellés blancs, « Nouveau » au centre, envois comptés. */
function AgentBar({ pathname, bottom, badge, danger }: { pathname: string; bottom: number; badge: number; danger: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const tab = (t: (typeof AGENT_TABS)[number]) => (
    <NavTab
      key={t.href}
      label={t.label}
      a11y={t.label}
      Icon={t.Icon}
      active={pathname === t.href}
      onPress={() => router.replace(t.href)}
      count={t.href === "/envois" ? badge : 0}
      danger={danger}
    />
  );
  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(bottom, 10) }]}>
      <View style={styles.bar} accessibilityRole="tablist">
        {tab(AGENT_TABS[0])}
        {tab(AGENT_TABS[1])}
        <CenterButton label="Nouveau" a11y="Nouveau : visite, enrôlement, diagnostic" Icon={Plus} onPress={() => setOpen(true)} />
        {tab(AGENT_TABS[2])}
        {tab(AGENT_TABS[3])}
      </View>
      <NewSheet open={open} onClose={() => setOpen(false)} />
    </View>
  );
}

type Choice = { key: string; art: React.ReactNode; label: string; hint: string; go: () => void; need?: string[]; count?: number; gold?: boolean; muted?: boolean };

/**
 * Menu « Nouveau » (V2) : une seule entrée pour tout ce que l'agent crée sur le terrain. Les choix
 * suivent les droits de l'agent dans l'espace (relus depuis la copie hors ligne de l'espace). Les
 * demandes d'aide des producteurs y sont aussi, avec le nombre à traiter.
 */
export function NewSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { workspace } = useSession();
  const [perms, setPerms] = useState<string[] | null>(null);
  const [help, setHelp] = useState(0);
  useEffect(() => {
    if (!open || !workspace) return;
    void cachedGet<WorkspaceContext>(api, "/api/v1/workspace/", { workspace })
      .then((r) => setPerms(r.data.permissions))
      .catch(() => setPerms(null));
    void cachedGet<unknown[]>(api, "/api/v1/help-requests/", { workspace, query: { status: "open" } })
      .then((r) => setHelp(Array.isArray(r.data) ? r.data.length : 0))
      .catch(() => undefined);
  }, [open, workspace]);
  const go = (href: Parameters<typeof router.push>[0]) => () => {
    onClose();
    router.push(href);
  };
  const main: Choice[] = [
    { key: "visit", art: <ShortcutArt kind="visit" size={52} />, label: "Nouvelle visite", hint: "Choisir la parcelle, remplir la fiche", go: go(visitRoute()), need: ["visits.create"] },
    { key: "parc", art: <FieldArt kind="units" size={52} />, label: "Enrôler une parcelle", hint: "Tour du champ au GPS, AgroID", go: go(ENROL_ROUTE), need: ["parcels.create"] },
    { key: "prod", art: <ShortcutArt kind="enrol" size={52} />, label: "Enrôler un producteur", hint: "Identité et accord", go: go("/producteurs/nouveau"), need: ["producers.create"] },
    { key: "diag", art: <ShortcutArt kind="diag" size={52} />, label: "Diagnostic photo", hint: "Photographier une plante malade", go: go("/diagnostic/nouveau"), need: ["diagnostics.request"] },
  ];
  const more: Choice[] = [
    { key: "aide", art: <FieldArt kind="call" size={34} />, label: "Demandes d'aide", hint: help ? `${help} à traiter` : "Questions des producteurs", go: go("/demandes"), need: ["producers.view"], count: help },
    { key: "scan", art: <StepArt kind="scan" size={34} />, label: "Scanner", hint: "Lire un QR AgroID", go: go("/scanner"), need: ["parcels.view"] },
    { key: "reen", art: <FieldArt kind="idcard" size={34} />, label: "Ré-enrôler", hint: "Mettre à jour un producteur", go: go("/reenrolement"), need: ["producers.create"] },
    { key: "iti", art: <FieldArt kind="route" size={34} />, label: "Itinéraires", hint: "Cocher les étapes", go: go("/itineraire"), need: ["crop_cycles.manage"] },
    { key: "pes", art: <FieldArt kind="weigh" size={34} />, label: "Pesée", hint: "Peser une récolte", go: go("/pesee"), need: ["crop_cycles.manage"] },
    { key: "meteo", art: <FieldArt kind="weather" size={34} />, label: "Météo", hint: "Envoyer un conseil météo", go: go("/conseil-meteo"), need: ["visits.create"] },
  ];
  const allowed = (c: Choice) => !perms || !c.need || c.need.some((n) => perms.includes(n));
  return <ChoiceSheet open={open} onClose={onClose} title="Que voulez-vous faire ?" main={main.filter(allowed)} more={more.filter(allowed)} moreTitle="Autres actions" />;
}

/**
 * Menu « Services » du producteur (2027) : le bouton doré du milieu ouvre ce qu'il peut demander
 * ou consulter : diagnostic d'une plante, conseils météo et cultures, question à son agent, ses
 * travaux, puis ses diagnostics, sa récolte et ses alertes.
 */
export function ProducerSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { workspace } = useSession();
  const [elig, setElig] = useState<Eligibility | null>(null);
  useEffect(() => {
    if (!open || !workspace) return;
    void cachedGet<Eligibility>(api, "/api/v1/me/diagnostic-eligibility/", { workspace })
      .then((r) => setElig(r.data))
      .catch(() => undefined);
  }, [open, workspace]);
  // Décision du 01/01/2027 : fermé hors des étapes à surveiller, grisé avec la date ; l'agent aide.
  const diag = diagnosticState(elig);
  const go = (href: Parameters<typeof router.push>[0]) => () => {
    onClose();
    router.push(href);
  };
  const main: Choice[] = [
    diag.open
      ? { key: "diag", art: <ShortcutArt kind="diag" size={52} />, label: "Plante malade", hint: "Une photo, la réponse de l'agronome", go: go("/maladie"), gold: true }
      : { key: "diag", art: <ShortcutArt kind="diag" size={52} />, label: "Plante malade", hint: `${diag.hint}. D'ici là : votre agent`, go: go("/demande-aide"), muted: true },
    { key: "conseils", art: <FieldArt kind="weather" size={52} />, label: "Conseils", hint: "Météo et conseils pour vos cultures", go: go("/conseils") },
    { key: "aide", art: <FieldArt kind="call" size={52} />, label: "Demander de l'aide", hint: "Écrire ou parler à votre agent", go: go("/demande-aide") },
    { key: "travaux", art: <FieldArt kind="route" size={52} />, label: "Mes travaux", hint: "Les étapes de la semaine", go: go("/travaux") },
  ];
  const more: Choice[] = [
    { key: "diags", art: <FieldArt kind="camera" size={34} />, label: "Mes diagnostics", hint: "Vos photos et les réponses", go: go("/diagnostic") },
    { key: "recolte", art: <ShortcutArt kind="weigh" size={34} />, label: "Ma récolte", hint: "Déclarer et suivre", go: go("/recolte") },
    { key: "alertes", art: <FieldArt kind="shield" size={34} />, label: "Alertes", hint: "Risques sur vos champs", go: go("/alertes") },
  ];
  return <ChoiceSheet open={open} onClose={onClose} title="Mes services" main={main} more={more} moreTitle="Aussi" />;
}

/** Feuille qui monte du bas : grandes tuiles, puis une rangée de petites. */
function ChoiceSheet({ open, onClose, title, main, more, moreTitle }: { open: boolean; onClose: () => void; title: string; main: Choice[]; more: Choice[]; moreTitle: string }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <ModalFrame>
      <Pressable style={styles.dim} onPress={onClose} accessibilityRole="button" accessibilityLabel="Fermer le menu" />
      <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]} accessibilityViewIsModal>
        <View style={styles.handle} />
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <T style={[styles.sheetTitle, { flex: 1 }]} accessibilityRole="header">
            {title}
          </T>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Fermer" hitSlop={10} style={styles.closeRound}>
            <X size={20} color={colors.ink} strokeWidth={2.2} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 4 }} bounces={false}>
          <View style={styles.grid}>
            {main.map((c) => (
              <Pressable
                key={c.key}
                onPress={c.go}
                accessibilityRole="button"
                accessibilityLabel={`${c.label}. ${c.hint}`}
                style={({ pressed }) => [styles.tileBig, c.gold && { backgroundColor: colors.gold }, c.muted && styles.tileMuted, pressed && { transform: [{ scale: 0.98 }], opacity: 0.9 }]}
              >
                <View style={c.muted ? { opacity: 0.45 } : undefined}>{c.art}</View>
                <T style={{ fontSize: 16, fontWeight: "600", textAlign: "center" }} numberOfLines={2}>
                  {c.label}
                </T>
                <T style={{ fontSize: 13, color: c.gold ? colors.night : c.muted ? colors.warning : colors.muted, textAlign: "center" }} numberOfLines={3}>
                  {c.hint}
                </T>
              </Pressable>
            ))}
          </View>
          {more.length ? (
            <>
              <T style={{ fontSize: 14, color: colors.muted }}>{moreTitle}</T>
              <View style={styles.moreRow}>
                {more.map((c) => (
                  <Pressable key={c.key} onPress={c.go} accessibilityRole="button" accessibilityLabel={`${c.label}. ${c.hint}`} style={({ pressed }) => [styles.more, pressed && { opacity: 0.85 }]}>
                    <View>
                      {c.art}
                      {c.count ? <Badge count={c.count} danger={false} /> : null}
                    </View>
                    <T style={{ fontSize: 13, fontWeight: "500", textAlign: "center" }} numberOfLines={2}>
                      {c.label}
                    </T>
                  </Pressable>
                ))}
              </View>
            </>
          ) : null}
        </ScrollView>
      </View>
      </ModalFrame>
    </Modal>
  );
}

/** Icônes et libellés au repos : blancs sur le vert de la barre (contraste ≥ 4,5:1). */
const NAV_IDLE = "#FFFFFF";
/** Taille du bouton central. */
const FAB = 70;

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.forest, borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingTop: 8, shadowColor: "#1B1D1C", shadowOpacity: 0.12, shadowRadius: 16, shadowOffset: { width: 0, height: -4 }, elevation: 8 },
  bar: { height: 68, flexDirection: "row", alignItems: "center" },
  tab: { flex: 1, minHeight: 60, alignItems: "center", justifyContent: "flex-end", gap: 5, paddingBottom: 2 },
  pill: { width: 56, height: 30, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 13 },
  fab: {
    width: FAB,
    height: FAB,
    marginTop: -40,
    marginBottom: -2,
    alignItems: "center",
    justifyContent: "center",
    paddingLeft: 4,
  },
  badge: { position: "absolute", top: -4, right: 6, minWidth: 19, height: 19, borderRadius: 10, paddingHorizontal: 4, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: colors.forest },
  badgeText: { fontSize: 10, fontWeight: "700" },
  dim: { flex: 1, backgroundColor: "rgba(12,20,8,0.55)" },
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, maxHeight: "90%", backgroundColor: colors.surface, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 20, paddingTop: 12, gap: 14 },
  closeRound: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center", ...shadow.card },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  tileMuted: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.line, borderStyle: "dashed", shadowOpacity: 0, elevation: 0 },
  tileBig: { flexBasis: "47%", flexGrow: 1, minHeight: 168, borderRadius: 24, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center", gap: 6, padding: 14, ...shadow.card },
  handle: { width: 44, height: 5, borderRadius: 3, backgroundColor: colors.line, alignSelf: "center" },
  sheetTitle: { fontSize: 22, fontWeight: "600" },
  choice: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 72, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, backgroundColor: colors.canvas },
  choiceFirst: { backgroundColor: colors.brand50, borderColor: colors.lime },
  choiceIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  moreRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  more: { width: "30.5%", minWidth: 0, alignItems: "center", gap: 6, paddingVertical: 12, paddingHorizontal: 4, borderRadius: 20, backgroundColor: colors.canvas, ...shadow.card },
  close: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 56, borderRadius: 18, backgroundColor: colors.night },
  brand: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 6, marginBottom: 8 },
  logo: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.forest, alignItems: "center", justifyContent: "center" },
});
