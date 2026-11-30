import type * as React from "react";
import { useMemo, useState } from "react";
import { type LayoutChangeEvent, StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, G, Path, Pattern, Rect } from "react-native-svg";

import { T } from "@/components/ui";
import { type Bbox, type MultiPolygon, type Position, bboxOf, projector, svgPath } from "@/lib/geo";
import type { CachedParcel } from "@/lib/parcel-cache";
import { STATUS_COLORS } from "@/lib/parcel-labels";
import { colors } from "@/theme";

/**
 * Carte légère des parcelles : contours dessinés en vectoriel sur un fond « terre »,
 * sans tuiles, donc disponible hors ligne. Toucher une parcelle la sélectionne
 * (remplie d'or, bord blanc). `interactive={false}` : simple aperçu (accueil).
 */
export function ParcelSvgMap({
  parcels,
  selectedId,
  onSelect,
  position,
  height = 360,
  radius: frameRadius = 22,
  interactive = true,
  padding = 28,
  children,
}: {
  parcels: CachedParcel[];
  selectedId?: string | null;
  onSelect?: (p: CachedParcel | null) => void;
  position?: Position | null;
  height?: number;
  radius?: number;
  interactive?: boolean;
  /** Marge autour des contours (px). */
  padding?: number;
  /** Éléments posés sur la carte (recherche, fiche de la parcelle choisie…). */
  children?: React.ReactNode;
}) {
  const [width, setWidth] = useState(0);
  const drawable = useMemo(() => parcels.filter((p) => p.geometry), [parcels]);
  const bbox = useMemo<Bbox | null>(() => {
    const b = bboxOf(drawable.map((p) => p.geometry as MultiPolygon));
    if (!b || !position) return b;
    return [Math.min(b[0], position[0]), Math.min(b[1], position[1]), Math.max(b[2], position[0]), Math.max(b[3], position[1])];
  }, [drawable, position]);
  const proj = useMemo(() => (bbox && width ? projector(bbox, width, height, padding) : null), [bbox, width, height, padding]);

  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));

  return (
    <View
      style={[styles.frame, { height, borderRadius: frameRadius }]}
      onLayout={onLayout}
      accessibilityLabel="Carte des parcelles"
      accessibilityRole="image"
      pointerEvents={interactive ? "auto" : "none"}
    >
      {proj ? (
        <Svg width={width} height={height}>
          <Defs>
            <Pattern id="carte-grille" width={32} height={32} patternUnits="userSpaceOnUse">
              <Path d="M32 0H0V32" fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth={1} />
            </Pattern>
          </Defs>
          <Rect width={width} height={height} fill="url(#carte-grille)" />
          <G>
            {drawable.map((p) => {
              const selected = p.id === selectedId;
              const color = STATUS_COLORS[p.status] ?? colors.lineStrong;
              return (
                <Path
                  key={p.id}
                  d={svgPath(p.geometry as MultiPolygon, proj)}
                  fill={selected ? colors.gold : color}
                  fillOpacity={selected ? 0.5 : 0.28}
                  fillRule="evenodd"
                  stroke={selected ? "#FFFFFF" : colors.gold}
                  strokeOpacity={selected ? 1 : 0.85}
                  strokeWidth={selected ? 3 : 1.6}
                  strokeLinejoin="round"
                  onPress={() => onSelect?.(p)}
                />
              );
            })}
            {position ? (
              <>
                <Circle cx={proj.project(position)[0]} cy={proj.project(position)[1]} r={11} fill="#4C8DF6" fillOpacity={0.25} />
                <Circle cx={proj.project(position)[0]} cy={proj.project(position)[1]} r={5.5} fill="#4C8DF6" stroke="#fff" strokeWidth={2} />
              </>
            ) : null}
          </G>
        </Svg>
      ) : (
        <View style={styles.empty}>
          <T style={{ color: "rgba(255,255,255,0.85)", textAlign: "center" }}>Aucun contour à afficher.</T>
        </View>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { backgroundColor: colors.mapGround, overflow: "hidden" },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", padding: 20 },
});
