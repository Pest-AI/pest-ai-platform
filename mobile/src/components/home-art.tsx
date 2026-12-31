/**
 * Illustrations de l'accueil (2027), dessinées en vectoriel : pas de photo à télécharger, rien à
 * mettre en cache, nettes sur tous les écrans.
 */
import type { ReactNode } from "react";
import { View } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Line, Path, Rect, Stop } from "react-native-svg";

import type { Sky } from "@/lib/home-weather";

/** Ciel du jour : soleil, nuages, pluie ou orage (style des icônes météo des apps grand public). */
export function SkyArt({ sky, size = 92 }: { sky: Sky; size?: number }) {
  const sun = sky === "clear" || sky === "partly";
  const cloud = sky !== "clear";
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {sun ? (
        <G>
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i * Math.PI) / 4;
            const cx = sky === "clear" ? 50 : 62;
            const cy = sky === "clear" ? 50 : 36;
            return <Line key={i} x1={cx + Math.cos(a) * 24} y1={cy + Math.sin(a) * 24} x2={cx + Math.cos(a) * 31} y2={cy + Math.sin(a) * 31} stroke="#F5B400" strokeWidth={4} strokeLinecap="round" />;
          })}
          <Circle cx={sky === "clear" ? 50 : 62} cy={sky === "clear" ? 50 : 36} r={18} fill="#FFC83D" stroke="#F5B400" strokeWidth={2} />
        </G>
      ) : null}
      {cloud ? (
        <G>
          <Path
            d="M24 78 C12 78 8 66 16 59 C14 47 28 41 36 47 C40 35 60 33 66 46 C78 44 86 54 82 64 C90 68 86 78 78 78 Z"
            fill={sky === "storm" ? "#9DB4C9" : "#BFE0F5"}
            stroke="#1F6FB0"
            strokeWidth={3}
            strokeLinejoin="round"
          />
          {sky === "rain" || sky === "storm"
            ? [30, 46, 62].map((x) => <Line key={x} x1={x} y1={86} x2={x - 5} y2={96} stroke="#1F6FB0" strokeWidth={3.5} strokeLinecap="round" />)
            : null}
          {sky === "storm" ? <Path d="M52 80 L44 92 L52 92 L47 100" stroke="#F5B400" strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
        </G>
      ) : null}
    </Svg>
  );
}

const TONES = {
  forest: ["#2F5A1E", "#4E8A2C", "#B5DB7C"],
  gold: ["#5E6B1E", "#9AA52F", "#F2D46B"],
  danger: ["#5A3A1E", "#8A6A2C", "#E7C27C"],
  info: ["#1E4F5A", "#2C7A8A", "#9FD6D9"],
} as const;
export type FieldTone = keyof typeof TONES;

/**
 * Vue de champ stylisée (rangs de culture vus d'en haut), comme les photos des apps agricoles.
 * `seed` fait varier l'angle des rangs pour que deux cartes voisines ne se ressemblent pas.
 */
export function FieldArt({ tone = "forest", seed = 0, height = 120, children }: { tone?: FieldTone; seed?: number; height?: number; children?: ReactNode }) {
  const [dark, mid, light] = TONES[tone];
  const id = `f${tone}${seed}`;
  const angle = [-28, -16, -36, -22][seed % 4];
  return (
    <View style={{ height, overflow: "hidden", position: "relative" }}>
      <Svg width="100%" height="100%" viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" style={{ position: "absolute" }}>
        <Defs>
          <LinearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={mid} />
            <Stop offset="1" stopColor={dark} />
          </LinearGradient>
          <LinearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#000" stopOpacity={0} />
            <Stop offset="1" stopColor="#000" stopOpacity={0.28} />
          </LinearGradient>
        </Defs>
        <Rect width="200" height="120" fill={`url(#${id}g)`} />
        <G transform={`rotate(${angle} 100 60)`}>
          {Array.from({ length: 40 }, (_, i) => (
            <Rect key={i} x={-60 + i * 8.5} y={-60} width={2.6 + ((i * 7 + seed) % 3) * 0.8} height={260} fill={light} opacity={0.16 + ((i + seed) % 4) * 0.05} rx={1.5} />
          ))}
        </G>
        <Ellipse cx={30 + (seed % 3) * 50} cy={100} rx={70} ry={26} fill={light} opacity={0.12} />
        <Rect width="200" height="120" fill={`url(#${id}s)`} />
      </Svg>
      {children}
    </View>
  );
}
