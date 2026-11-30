import { useMemo } from "react";
import { View } from "react-native";
import Svg, { Circle, Defs, Path, Pattern, Rect } from "react-native-svg";

import { type MultiPolygon, bboxOf, projector, svgPath } from "@/lib/geo";
import { colors } from "@/theme";

/**
 * Vignette du contour réel d'une parcelle, tracé en or sur fond forêt, sur une trame de
 * sillons. Sans contour (position seule), un point marque l'emplacement.
 */
export function ParcelShape({ geometry, size = 56, radius = 14, tone = "gold" }: { geometry: MultiPolygon | null; size?: number; radius?: number; tone?: "gold" | "leaf" }) {
  const d = useMemo(() => {
    if (!geometry) return null;
    const b = bboxOf([geometry]);
    return b ? svgPath(geometry, projector(b, size, size, size * 0.16)) : null;
  }, [geometry, size]);
  const stroke = tone === "gold" ? colors.gold : "#7ACB80";
  const id = `sillon-${size}`;
  return (
    <View style={{ width: size, height: size, borderRadius: radius, overflow: "hidden", backgroundColor: colors.deep }} accessible={false}>
      <Svg width={size} height={size}>
        <Defs>
          <Pattern id={id} width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
            <Rect width={6} height={1} fill="rgba(255,255,255,0.06)" />
          </Pattern>
        </Defs>
        <Rect width={size} height={size} fill={`url(#${id})`} />
        {d ? (
          <Path d={d} fill={tone === "gold" ? "rgba(232,170,23,0.22)" : "rgba(122,203,128,0.22)"} stroke={stroke} strokeWidth={Math.max(1.5, size / 36)} strokeLinejoin="round" />
        ) : (
          <>
            <Circle cx={size / 2} cy={size / 2} r={size / 5} fill="rgba(232,170,23,0.2)" />
            <Circle cx={size / 2} cy={size / 2} r={size / 14} fill={stroke} />
          </>
        )}
      </Svg>
    </View>
  );
}
