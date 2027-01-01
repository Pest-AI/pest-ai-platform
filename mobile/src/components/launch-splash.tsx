import { Image } from "expo-image";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { applyStatusBar, screenStatusBar } from "@/lib/status-bar";
import { colors } from "@/theme";

/**
 * Écran de lancement (2027) : fond vert PEST AI, formes emboîtées de plus en plus claires vers le
 * centre, et le logo sur une forme blanche. La forme est le contour du « P » du logo : trois coins
 * arrondis, le coin bas gauche en pointe. Affiché à chaque ouverture de l'app, puis il s'efface.
 */

/** Contour du « P » dans un carré de côté `s` centré en (cx, cy) : coin bas gauche en pointe. */
export function pinPath(cx: number, cy: number, s: number): string {
  const x = cx - s / 2;
  const y = cy - s / 2;
  const r = s * 0.46;
  return [
    `M${x},${y + s}`,
    `L${x},${y + r}`,
    `A${r},${r} 0 0 1 ${x + r},${y}`,
    `L${x + s - r},${y}`,
    `A${r},${r} 0 0 1 ${x + s},${y + r}`,
    `L${x + s},${y + s - r}`,
    `A${r},${r} 0 0 1 ${x + s - r},${y + s}`,
    "Z",
  ].join(" ");
}

/** Anneaux, du plus grand au plus petit : du vert de la marque vers un vert plus clair. */
export const SPLASH_RINGS = [
  { size: 660, fill: "#086B41" },
  { size: 490, fill: "#157750" },
  { size: 340, fill: "#27875F" },
] as const;
export const SPLASH_CORE = 250;
const W = 390;
const H = 844;
const CX = W / 2;
const CY = H / 2;

/** Une seule fois par lancement : revenir sur l'app sans la relancer ne la remontre pas. */
let shown = false;

export function LaunchSplash() {
  const [visible, setVisible] = useState(!shown);
  const fade = useRef(new Animated.Value(1)).current;
  const grow = useRef(new Animated.Value(0)).current;
  const done = useRef(false);

  useEffect(() => {
    if (!visible) return;
    shown = true;
    applyStatusBar("light");
    // La page web montre le même écran pendant le chargement : on le retire, celui-ci prend le relais.
    if (Platform.OS === "web" && typeof document !== "undefined") document.getElementById("boot-splash")?.remove();
    let timer: ReturnType<typeof setTimeout> | undefined;
    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (reduce) grow.setValue(1);
        else Animated.timing(grow, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== "web" }).start();
        timer = setTimeout(close, reduce ? 900 : 1500);
      });
    return () => clearTimeout(timer);
  }, []);

  function close() {
    if (done.current) return;
    done.current = true;
    Animated.timing(fade, { toValue: 0, duration: 320, easing: Easing.in(Easing.quad), useNativeDriver: Platform.OS !== "web" }).start(() => {
      applyStatusBar(screenStatusBar());
      setVisible(false);
    });
  }

  if (!visible) return null;
  const ringScale = grow.interpolate({ inputRange: [0, 1], outputRange: [1.12, 1] });
  const coreScale = grow.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0.7, 1.04, 1] });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { opacity: fade }]} accessibilityLabel="PEST AI" accessibilityRole="image">
      <Pressable onPress={close} style={StyleSheet.absoluteFill} accessibilityLabel="Passer l'écran de lancement">
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: ringScale }] }]}>
          <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
            {SPLASH_RINGS.map((r) => (
              <Path key={r.size} d={pinPath(CX, CY, r.size)} fill={r.fill} />
            ))}
          </Svg>
        </Animated.View>
        <View style={styles.center} pointerEvents="none">
          <Animated.View style={[styles.core, { transform: [{ scale: coreScale }] }]}>
            <Svg width={SPLASH_CORE_PX} height={SPLASH_CORE_PX} viewBox={`0 0 ${SPLASH_CORE} ${SPLASH_CORE}`} style={StyleSheet.absoluteFill}>
              <Path d={pinPath(SPLASH_CORE / 2, SPLASH_CORE / 2, SPLASH_CORE)} fill="#FFFFFF" />
            </Svg>
            <Image source={require("../../assets/brand/pest-ai-mark.png")} style={[styles.mark, { position: "relative" }]} contentFit="contain" accessible={false} />
          </Animated.View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

/** Taille du cœur blanc à l'écran (points). */
const SPLASH_CORE_PX = 176;

const styles = StyleSheet.create({
  root: { backgroundColor: colors.forest, zIndex: 1000, elevation: 1000 },
  center: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  core: { width: SPLASH_CORE_PX, height: SPLASH_CORE_PX, alignItems: "center", justifyContent: "center" },
  mark: { width: 96, height: 106, marginLeft: 8 },
});
