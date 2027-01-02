/**
 * Illustration d'Aide et support (02/01/2027) : Fary au centre, une bulle or, une bulle blanche et
 * une coche autour, sur une tache vert pâle. Même trait que les dessins de l'app (contour sombre,
 * aplats vert et or).
 */
import { Image, View } from "react-native";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";

import { colors } from "@/theme";

const INK = "#1D2A22";

export function SupportArt({ width = 320 }: { width?: number }) {
  const h = Math.round((width * 210) / 320);
  const fary = Math.round(width * 0.42);
  return (
    <View style={{ width, height: h }} accessible accessibilityLabel="Fary, la mascotte PEST AI, prête à vous aider">
      <Svg width={width} height={h} viewBox="0 0 320 210" aria-hidden>
        <Ellipse cx={162} cy={128} rx={132} ry={76} fill={colors.brand50} />
        <G stroke={INK} strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round">
          <Path d="M30 30 h108 a14 14 0 0 1 14 14 v30 a14 14 0 0 1 -14 14 h-58 l-16 16 v-16 h-34 a14 14 0 0 1 -14 -14 v-30 a14 14 0 0 1 14 -14 z" fill={colors.gold} />
          <Circle cx={54} cy={59} r={6} fill="#fff" />
          <Circle cx={76} cy={59} r={6} fill="#fff" />
          <Circle cx={98} cy={59} r={6} fill="#fff" />
          <Circle cx={120} cy={59} r={6} fill="#fff" />
          <Rect x={160} y={18} width={44} height={40} rx={10} fill="#fff" />
          <Path d="M172 38 l7 7 l14 -14" stroke={colors.forest} strokeWidth={4} fill="none" />
          <Path d="M214 66 h78 a14 14 0 0 1 14 14 v26 a14 14 0 0 1 -14 14 h-16 v14 l-16 -14 h-46 a14 14 0 0 1 -14 -14 v-26 a14 14 0 0 1 14 -14 z" fill="#fff" />
        </G>
        <Rect x={218} y={84} width={70} height={7} rx={3.5} fill={colors.forest} />
        <Rect x={218} y={99} width={46} height={7} rx={3.5} fill={colors.leaf} />
        <Circle cx={298} cy={160} r={6} fill={colors.gold} />
        <Circle cx={24} cy={140} r={5} fill={colors.forest} />
        <Circle cx={250} cy={30} r={4} fill={colors.leaf} />
      </Svg>
      <Image
        source={require("../../assets/brand/fary.png")}
        style={{ position: "absolute", left: (width - fary) / 2, bottom: 0, width: fary, height: fary }}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
      />
    </View>
  );
}
