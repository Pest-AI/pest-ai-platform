/**
 * Briques du nouveau design (lot 19, maquettes « App agent · version 2 ») : en-tête vert arrondi,
 * grandes tuiles à icône, chiffres sur fond vert, pastilles et carrés d'icône colorés.
 * Peu de texte, des icônes et de grandes zones à toucher.
 */
import type { LucideIcon } from "lucide-react-native";
import { ChevronLeft } from "lucide-react-native";
import * as React from "react";
import { createContext, useContext } from "react";
import { Pressable, StyleSheet, View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { T } from "@/components/ui";
import { StatusLight } from "@/lib/status-bar";
import { colors, radius, shadow } from "@/theme";

export type Tone = "forest" | "success" | "warning" | "danger" | "orange" | "info" | "neutral";

/** Couleur du texte et du fond clair de chaque ton. */
export const TONES: Record<Tone, { fg: string; bg: string }> = {
  forest: { fg: colors.forest, bg: colors.brand50 },
  success: { fg: colors.success, bg: colors.brand50 },
  warning: { fg: colors.warning, bg: colors.warningBg },
  danger: { fg: colors.danger, bg: colors.dangerBg },
  orange: { fg: colors.orange, bg: colors.orangeBg },
  info: { fg: colors.info, bg: colors.infoBg },
  neutral: { fg: colors.muted, bg: colors.subtle },
};

/**
 * Haut des écrans (règle 2027) :
 * - écrans de la barre du bas (`main`) : bande verte arrondie, le contenu passe par-dessus ;
 * - écrans ouverts depuis un autre : en-tête clair (boutons ronds blancs, titre centré), puis le
 *   reste de la bande (chiffres, étape, pastilles…) dans une carte verte. Sans autre contenu que le
 *   titre, pas de carte.
 */
export function GreenBand({ children, style, bottom = 28, main = false }: { children?: React.ReactNode; style?: ViewStyle; bottom?: number; main?: boolean }) {
  const insets = useSafeAreaInsets();
  if (main) {
    return (
      <View style={[styles.band, { paddingTop: insets.top + 18, paddingBottom: bottom }, style]}>
        <StatusLight />
        {children}
      </View>
    );
  }
  const head = findTitle(children);
  const content = hasContent(children);
  return (
    <View style={{ paddingTop: insets.top + 12, paddingBottom: content ? 4 : 0 }}>
      {head ? <LightHeader {...head} /> : null}
      {content ? (
        <BandMode.Provider value="card">
          <View style={[styles.heroCard, style]}>{children}</View>
        </BandMode.Provider>
      ) : null}
    </View>
  );
}

type TitleProps = { title: string; subtitle?: string; onBack?: () => void; right?: React.ReactNode };

/** Où l'on dessine : dans la carte verte (le titre est déjà en haut), dans l'en-tête clair, ou ailleurs. */
const BandMode = createContext<"card" | "header" | null>(null);

function findTitle(children: React.ReactNode): TitleProps | null {
  let found: TitleProps | null = null;
  React.Children.forEach(children, (c) => {
    if (found || !React.isValidElement(c)) return;
    const el = c as React.ReactElement<{ children?: React.ReactNode }>;
    if (el.type === BandTitle) found = el.props as unknown as TitleProps;
    else if (el.type === View || el.type === React.Fragment) found = findTitle(el.props.children);
  });
  return found;
}

/** Vrai s'il reste autre chose que le titre (dans les vues qui l'enveloppent). */
function hasContent(children: React.ReactNode): boolean {
  let any = false;
  React.Children.forEach(children, (c) => {
    if (any || c === null || c === undefined || typeof c === "boolean") return;
    if (!React.isValidElement(c)) {
      any = true;
      return;
    }
    const el = c as React.ReactElement<{ children?: React.ReactNode }>;
    if (el.type === BandTitle) return;
    if (el.type === View || el.type === React.Fragment) any = hasContent(el.props.children);
    else any = true;
  });
  return any;
}

/** En-tête clair : retour et actions en boutons ronds blancs, titre au centre. */
function LightHeader({ title, subtitle, onBack, right }: TitleProps) {
  return (
    <View style={styles.lightRow}>
      <View style={styles.side}>{onBack ? <RoundButton Icon={ChevronLeft} label="Retour" onPress={onBack} light /> : null}</View>
      <View style={{ flex: 1, minWidth: 0, alignItems: "center" }}>
        <T accessibilityRole="header" style={styles.lightTitle} numberOfLines={1}>
          {title}
        </T>
        {subtitle ? (
          <T style={styles.lightSubtitle} numberOfLines={1}>
            {subtitle}
          </T>
        ) : null}
      </View>
      <View style={[styles.side, { alignItems: "flex-end" }]}>
        <BandMode.Provider value="header">{right}</BandMode.Provider>
      </View>
    </View>
  );
}

/** Style du titre de la bande verte : partagé avec les écrans du producteur (2027). */
export const bandTitleStyle = { color: "#fff", fontSize: 26, fontWeight: "600" } as const;
export const bandSubtitleStyle = { color: colors.onForestMuted, fontSize: 15, fontWeight: "400", marginTop: 2 } as const;

/** Barre de titre sur la bande verte : retour, titre (et sous-titre), actions à droite. */
export function BandTitle({
  title,
  subtitle,
  onBack,
  right,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: React.ReactNode;
}) {
  if (useContext(BandMode) === "card") return null;
  return (
    <View style={styles.titleRow}>
      {onBack ? <RoundButton Icon={ChevronLeft} label="Retour" onPress={onBack} /> : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T accessibilityRole="header" style={styles.title} numberOfLines={1}>
          {title}
        </T>
        {subtitle ? (
          <T style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </T>
        ) : null}
      </View>
      {right}
    </View>
  );
}

/** Bouton rond translucide de la bande verte (retour, notifications…), avec pastille or. */
export function RoundButton({
  Icon,
  label,
  onPress,
  dot,
  gold,
  light: lightProp,
}: {
  Icon: LucideIcon;
  label: string;
  onPress: () => void;
  dot?: boolean;
  gold?: boolean;
  light?: boolean;
}) {
  const mode = useContext(BandMode);
  const light = lightProp || mode === "header";
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.round, light && styles.roundLight, gold && { backgroundColor: colors.gold }, pressed && { opacity: 0.8 }]}
    >
      <Icon size={22} color={gold || light ? colors.night : "#fff"} strokeWidth={2.1} />
      {dot ? <View style={[styles.roundDot, light && { borderColor: colors.canvas }]} /> : null}
    </Pressable>
  );
}

/** Grande tuile carrée : icône et un ou deux mots. La première est or. */
export function BigTile({
  Icon,
  label,
  onPress,
  primary,
  count = 0,
}: {
  Icon: LucideIcon;
  label: string;
  onPress: () => void;
  primary?: boolean;
  count?: number;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={count ? `${label}, ${count} nouveau${count > 1 ? "x" : ""}` : label}
      style={({ pressed }) => [styles.tile, primary ? styles.tilePrimary : shadow.card, pressed && { transform: [{ scale: 0.97 }] }]}
    >
      <Icon size={32} color={primary ? colors.night : colors.forest} strokeWidth={1.8} />
      <T style={styles.tileLabel} numberOfLines={1}>
        {label}
      </T>
      {count ? (
        <View style={styles.tileBadge}>
          <T style={{ fontSize: 12, fontWeight: "700", color: "#fff" }}>{count > 99 ? "99+" : count}</T>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Chiffre sur la bande verte (producteurs, parcelles, alertes). */
export function BandStat({ value, label, onPress, alert }: { value: string; label: string; onPress?: () => void; alert?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={`${label} : ${value}`}
      style={({ pressed }) => [styles.stat, pressed && { opacity: 0.75 }]}
    >
      <T style={[styles.statValue, alert && { color: "#FFB4A9" }]}>{value}</T>
      <T style={styles.statLabel} numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
}

/** Pastille de couleur (état, gravité). */
export function Pill({ label, tone = "neutral", Icon }: { label: string; tone?: Tone; Icon?: LucideIcon }) {
  const t = TONES[tone];
  return (
    <View style={[styles.pill, { backgroundColor: t.bg }]}>
      {Icon ? <Icon size={14} color={t.fg} strokeWidth={2.4} /> : null}
      <T style={{ fontSize: 12, fontWeight: "700", color: t.fg }} numberOfLines={1}>
        {label}
      </T>
    </View>
  );
}

/** Icône dans un carré arrondi coloré. */
export function IconBox({ Icon, tone = "forest", size = 44 }: { Icon: LucideIcon; tone?: Tone; size?: number }) {
  const t = TONES[tone];
  return (
    <View style={[styles.iconBox, { width: size, height: size, borderRadius: size * 0.32, backgroundColor: t.bg }]}>
      <Icon size={size * 0.5} color={t.fg} strokeWidth={2} />
    </View>
  );
}

const AVATAR_COLORS = [colors.forest, colors.leaf, colors.info, colors.warning, colors.danger, colors.muted];

/** Couleur stable d'un avatar, tirée du nom (même personne, même couleur partout). */
export function avatarColor(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

/** Rond plein avec les initiales. */
export function Initials({ text, seed, size = 44, gold }: { text: string; seed?: string; size?: number; gold?: boolean }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: gold ? colors.gold : avatarColor(seed ?? text),
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <T style={{ fontSize: size * 0.34, fontWeight: "700", color: gold ? colors.night : "#fff" }}>{text}</T>
    </View>
  );
}

/** Carte blanche sans bordure (le relief vient d'une ombre très légère). */
export function Panel({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[styles.panel, style]}>{children}</View>;
}

/** Titre de section, discret. */
export function SectionTitle({ children, right }: { children: string; right?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4 }}>
      <T style={{ fontSize: 20, fontWeight: "500" }}>{children}</T>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  band: {
    backgroundColor: colors.forest,
    borderBottomLeftRadius: radius.xxl,
    borderBottomRightRadius: radius.xxl,
    paddingHorizontal: 20,
  },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  lightRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 18, paddingBottom: 12, width: "100%", maxWidth: 760, alignSelf: "center" },
  side: { minWidth: 44, flexDirection: "row", gap: 8 },
  lightTitle: { fontSize: 20, fontWeight: "500", color: colors.night },
  lightSubtitle: { fontSize: 13, color: colors.muted, marginTop: 1 },
  roundLight: { backgroundColor: colors.canvas, ...shadow.card },
  heroCard: { backgroundColor: colors.forest, borderRadius: radius.xl, marginHorizontal: 18, padding: 16, width: "auto", maxWidth: 724, alignSelf: "stretch" },
  title: bandTitleStyle,
  subtitle: bandSubtitleStyle,
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  roundDot: {
    position: "absolute",
    top: 7,
    right: 8,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.gold,
    borderWidth: 2,
    borderColor: colors.forest,
  },
  tile: {
    flexBasis: "30%",
    flexGrow: 1,
    height: 104,
    borderRadius: radius.xl,
    backgroundColor: colors.canvas,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 6,
  },
  tilePrimary: { backgroundColor: colors.gold },
  tileLabel: { fontSize: 14, fontWeight: "500", color: colors.night },
  tileBadge: {
    position: "absolute",
    top: 10,
    right: 10,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 5,
    backgroundColor: colors.danger,
    alignItems: "center",
    justifyContent: "center",
  },
  stat: { flex: 1, borderRadius: radius.lg, backgroundColor: "rgba(255,255,255,0.1)", paddingVertical: 10, paddingHorizontal: 12 },
  statValue: { color: "#fff", fontSize: 26, fontWeight: "600" },
  statLabel: { color: colors.onForestMuted, fontSize: 13, fontWeight: "400" },
  pill: { flexDirection: "row", alignItems: "center", gap: 5, height: 28, borderRadius: 999, paddingHorizontal: 10, alignSelf: "flex-start" },
  iconBox: { alignItems: "center", justifyContent: "center" },
  panel: { backgroundColor: colors.canvas, borderRadius: 24, padding: 16, ...shadow.card },
});
