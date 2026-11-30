import { useMemo } from "react";
import { View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { type MultiPolygon, bboxOf, projector, svgPath } from "@/lib/geo";
import { colors } from "@/theme";

/**
 * Vignette du contour réel d'une parcelle : trait forêt sur fond clair (listes), ou
 * or sur fond profond (`tone="gold"`, sur la carte AgroID). Sans contour, un point marque
 * l'emplacement.
 */
export function ParcelShape({
  geometry,
  size = 44,
  radius = 11,
  tone = "light",
}: {
  geometry: MultiPolygon | null;
  size?: number;
  radius?: number;
  tone?: "light" | "gold" | "leaf";
}) {
  const d = useMemo(() => {
    if (!geometry) return null;
    const b = bboxOf([geometry]);
    return b ? svgPath(geometry, projector(b, size, size, size * 0.2)) : null;
  }, [geometry, size]);
  const dark = tone !== "light";
  const stroke = tone === "gold" ? colors.gold : tone === "leaf" ? "#7ACB80" : colors.forest;
  return (
    <View style={{ width: size, height: size, borderRadius: radius, overflow: "hidden", backgroundColor: dark ? colors.deep : colors.subtle }} accessible={false}>
      <Svg width={size} height={size}>
        {d ? (
          <Path d={d} fill={stroke} fillOpacity={dark ? 0.22 : 0.12} stroke={stroke} strokeWidth={Math.max(1.5, size / 28)} strokeLinejoin="round" />
        ) : (
          <>
            <Circle cx={size / 2} cy={size / 2} r={size / 5} fill={stroke} fillOpacity={0.15} />
            <Circle cx={size / 2} cy={size / 2} r={size / 14} fill={stroke} />
          </>
        )}
      </Svg>
    </View>
  );
}
