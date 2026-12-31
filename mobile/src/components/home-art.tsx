/**
 * Illustrations de l'accueil (2027), dessinées en vectoriel dans le style de la maquette : formes
 * pleines colorées, contour foncé. Nettes sur tous les écrans, rien à télécharger.
 */
import { View } from "react-native";
import Svg, { Circle, G, Line, Path, Rect } from "react-native-svg";

import type { Sky } from "@/lib/home-weather";

const INK = "#1B1D1C";
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" as const };

/** Ciel du jour : soleil, nuages, pluie ou orage ; lune la nuit. */
export function SkyArt({ sky, night = false, size = 92 }: { sky: Sky; night?: boolean; size?: number }) {
  const showSun = sky === "clear" || sky === "partly";
  const cloud = sky !== "clear";
  const cx = sky === "clear" ? 50 : 64;
  const cy = sky === "clear" ? 48 : 34;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" {...hidden}>
      {showSun && night ? (
        <G>
          <Path d={`M${cx + 6} ${cy - 20} A20 20 0 1 0 ${cx + 18} ${cy + 12} A15 15 0 1 1 ${cx + 6} ${cy - 20} Z`} fill="#FFD447" stroke={INK} strokeWidth={2.5} strokeLinejoin="round" />
          {(
            [
              [18, 18],
              [30, 8],
              [12, 34],
            ] as const
          ).map(([x, y]) => (
            <Path key={`${x}${y}`} d={`M${x} ${y - 5} L${x} ${y + 5} M${x - 5} ${y} L${x + 5} ${y} M${x - 3.5} ${y - 3.5} L${x + 3.5} ${y + 3.5} M${x - 3.5} ${y + 3.5} L${x + 3.5} ${y - 3.5}`} stroke={INK} strokeWidth={2} strokeLinecap="round" />
          ))}
        </G>
      ) : showSun ? (
        <G>
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i * Math.PI) / 4;
            return <Line key={i} x1={cx + Math.cos(a) * 24} y1={cy + Math.sin(a) * 24} x2={cx + Math.cos(a) * 31} y2={cy + Math.sin(a) * 31} stroke="#F5B400" strokeWidth={4} strokeLinecap="round" />;
          })}
          <Circle cx={cx} cy={cy} r={18} fill="#FFC83D" stroke="#E09A00" strokeWidth={2} />
        </G>
      ) : null}
      {cloud ? (
        <G>
          <Path
            d="M24 80 C12 80 8 68 16 61 C14 49 28 43 36 49 C40 37 60 35 66 48 C78 46 86 56 82 66 C90 70 86 80 78 80 Z"
            fill={sky === "storm" ? "#A9C2D8" : "#BFE0F5"}
            stroke={INK}
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
          {sky === "rain" || sky === "storm"
            ? [32, 48, 64].map((x) => <Line key={x} x1={x} y1={87} x2={x - 5} y2={97} stroke="#1F6FB0" strokeWidth={3.5} strokeLinecap="round" />)
            : null}
          {sky === "storm" ? <Path d="M54 82 L46 93 L54 93 L49 100" stroke="#F5B400" strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
        </G>
      ) : null}
    </Svg>
  );
}

/** Raccourcis de l'accueil : petites illustrations en couleur (visite, enrôlement, diagnostic, pesée). */
export function ShortcutArt({ kind, size = 46 }: { kind: "visit" | "enrol" | "diag" | "weigh"; size?: number }) {
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 64 64" {...hidden}>
        {kind === "visit" ? (
          <G stroke={INK} strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round">
            <Rect x={12} y={10} width={36} height={46} rx={6} fill="#2FA36B" />
            <Rect x={17} y={16} width={26} height={34} rx={3} fill="#FFFFFF" />
            <Rect x={23} y={6} width={14} height={9} rx={3} fill="#FFC83D" />
            <Path d="M22 32 L28 38 L39 25" fill="none" stroke="#00623A" strokeWidth={3.2} />
            <Circle cx={48} cy={48} r={9} fill="#FFC83D" />
            <Path d="M48 43 L48 53 M43 48 L53 48" />
          </G>
        ) : kind === "enrol" ? (
          <G stroke={INK} strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round">
            <Circle cx={27} cy={20} r={10} fill="#F2C9A0" />
            <Path d="M8 54 C8 40 16 34 27 34 C38 34 46 40 46 54 Z" fill="#3B8FD9" />
            <Circle cx={49} cy={44} r={10} fill="#2FA36B" />
            <Path d="M49 39 L49 49 M44 44 L54 44" stroke="#FFFFFF" strokeWidth={3} />
          </G>
        ) : kind === "diag" ? (
          <G stroke={INK} strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round">
            <Path d="M10 50 C10 26 26 10 50 10 C50 34 34 50 10 50 Z" fill="#5CC27F" />
            <Path d="M10 50 L36 24" fill="none" />
            <Circle cx={30} cy={34} r={3.5} fill="#D9482B" strokeWidth={1.6} />
            <Circle cx={40} cy={22} r={2.8} fill="#D9482B" strokeWidth={1.6} />
            <Circle cx={44} cy={44} r={11} fill="#FFFFFF" />
            <Path d="M52 52 L58 58" strokeWidth={4} />
          </G>
        ) : (
          <G stroke={INK} strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round">
            <Path d="M32 10 L32 50 M20 54 L44 54" />
            <Path d="M12 20 L52 20" />
            <Path d="M12 20 L5 36 L19 36 Z M52 20 L45 36 L59 36 Z" fill="#FFC83D" />
            <Path d="M5 36 C5 42 19 42 19 36 Z M45 36 C45 42 59 42 59 36 Z" fill="#FFC83D" />
            <Rect x={22} y={40} width={20} height={14} rx={4} fill="#2FA36B" />
            <Circle cx={32} cy={10} r={4} fill="#FFC83D" />
          </G>
        )}
      </Svg>
    </View>
  );
}

/** Arc du soleil entre le lever et le coucher (trait pointillé), soleil à l'heure du moment. */
export function SunArc({ progress, width = 180, height = 56 }: { progress: number; width?: number; height?: number }) {
  const rx = width / 2;
  const ry = height - 14;
  const a = Math.PI * (1 - progress);
  const sx = rx + (rx - 2) * Math.cos(a);
  const sy = height - 4 - ry * Math.sin(a);
  return (
    <Svg width={width} height={height} {...hidden}>
      <Path d={`M2 ${height - 4} A${rx - 2} ${ry} 0 0 1 ${width - 2} ${height - 4}`} fill="none" stroke={INK} strokeWidth={1.4} strokeDasharray="4 5" strokeLinecap="round" />
      {Array.from({ length: 8 }, (_, i) => {
        const t = (i * Math.PI) / 4;
        return <Line key={i} x1={sx + Math.cos(t) * 10} y1={sy + Math.sin(t) * 10} x2={sx + Math.cos(t) * 13} y2={sy + Math.sin(t) * 13} stroke="#F5B400" strokeWidth={2} strokeLinecap="round" />;
      })}
      <Circle cx={sx} cy={sy} r={7} fill="#FFC83D" stroke="#E09A00" strokeWidth={1.5} />
    </Svg>
  );
}
