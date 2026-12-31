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

export type FieldArtKind =
  | "visit"
  | "diag"
  | "weigh"
  | "soil"
  | "route"
  | "cycle"
  | "water"
  | "units"
  | "farmer"
  | "lab"
  | "shield"
  | "place"
  | "weather"
  | "camera"
  | "report"
  | "notes"
  | "vegetation";

/**
 * Illustrations de la fiche parcelle : même trait que les raccourcis de l'accueil (contour
 * sombre, aplats vert, jaune et bleu). `visit`, `diag` et `weigh` reprennent ceux de l'accueil.
 */
export function FieldArt({ kind, size = 40 }: { kind: FieldArtKind; size?: number }) {
  if (kind === "visit" || kind === "diag" || kind === "weigh") return <ShortcutArt kind={kind} size={size} />;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 64 64" {...hidden}>
        <G stroke={INK} strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round">
          {kind === "soil" ? (
            <>
              <Path d="M6 30 L58 30 L58 56 L6 56 Z" fill="#B7814F" />
              <Path d="M6 40 L58 40 M6 48 L58 48" fill="none" />
              <Path d="M18 30 C18 22 22 16 30 14 C30 22 26 28 18 30 Z" fill="#5CC27F" />
              <Path d="M24 30 L24 20" fill="none" />
              <Rect x={40} y={8} width={8} height={36} rx={3} fill="#FFC83D" />
              <Circle cx={44} cy={14} r={2} fill={INK} strokeWidth={0} />
            </>
          ) : kind === "route" ? (
            <>
              <Rect x={10} y={8} width={40} height={50} rx={6} fill="#FFFFFF" />
              <Path d="M18 20 L22 24 L28 17 M18 34 L22 38 L28 31" fill="none" stroke="#00623A" strokeWidth={3} />
              <Path d="M33 21 L43 21 M33 35 L43 35 M33 48 L43 48" fill="none" />
              <Rect x={18} y={44} width={8} height={8} rx={2} fill="#FFC83D" />
              <Circle cx={50} cy={50} r={9} fill="#2FA36B" />
              <Path d="M47 50 L53 50 M50 47 L53 50 L50 53" fill="none" stroke="#FFFFFF" strokeWidth={2.6} />
            </>
          ) : kind === "cycle" ? (
            <>
              <Path d="M16 40 L48 40 L44 58 L20 58 Z" fill="#D9824B" />
              <Path d="M32 40 L32 22" fill="none" />
              <Path d="M32 28 C22 28 16 22 15 12 C26 12 32 18 32 28 Z" fill="#5CC27F" />
              <Path d="M32 24 C40 24 47 19 49 9 C39 9 32 14 32 24 Z" fill="#2FA36B" />
            </>
          ) : kind === "water" || kind === "vegetation" ? (
            kind === "water" ? (
              <>
                <Path d="M32 6 C32 6 12 30 12 42 C12 53 21 60 32 60 C43 60 52 53 52 42 C52 30 32 6 32 6 Z" fill="#5BB8F0" />
                <Path d="M22 44 C22 50 26 53 31 54" fill="none" stroke="#FFFFFF" strokeWidth={3} />
              </>
            ) : (
              <>
                <Rect x={6} y={10} width={52} height={44} rx={6} fill="#FFFFFF" />
                <Rect x={12} y={16} width={18} height={14} rx={2} fill="#1F8A4C" />
                <Rect x={34} y={16} width={18} height={14} rx={2} fill="#8CC26A" />
                <Rect x={12} y={34} width={18} height={14} rx={2} fill="#E9CF7A" />
                <Rect x={34} y={34} width={18} height={14} rx={2} fill="#E8875A" />
              </>
            )
          ) : kind === "units" ? (
            <>
              <Path d="M8 16 L56 10 L58 52 L6 56 Z" fill="#8CC26A" />
              <Path d="M32 13 L32 54 M7 34 L57 31" fill="none" />
              <Path d="M14 22 L26 21 M38 20 L50 19 M14 42 L26 41 M38 40 L50 39" fill="none" stroke="#2F7A3E" strokeWidth={2} />
            </>
          ) : kind === "farmer" ? (
            <>
              <Path d="M8 58 C8 44 18 38 32 38 C46 38 56 44 56 58 Z" fill="#2FA36B" />
              <Circle cx={32} cy={24} r={11} fill="#C68A5C" />
              <Path d="M14 17 C20 15 44 15 50 17 L44 12 C40 6 24 6 20 12 Z" fill="#FFC83D" />
            </>
          ) : kind === "lab" ? (
            <>
              <Path d="M24 6 L40 6 M27 6 L27 24 L12 52 C10 56 13 59 17 59 L47 59 C51 59 54 56 52 52 L37 24 L37 6" fill="#FFFFFF" />
              <Path d="M17 44 L47 44 L52 52 C54 56 51 59 47 59 L17 59 C13 59 10 56 12 52 Z" fill="#5CC27F" />
              <Circle cx={28} cy={50} r={2.5} fill="#FFFFFF" strokeWidth={1.4} />
              <Circle cx={37} cy={53} r={2} fill="#FFFFFF" strokeWidth={1.4} />
            </>
          ) : kind === "shield" ? (
            <>
              <Path d="M32 6 L54 14 L54 32 C54 46 44 55 32 60 C20 55 10 46 10 32 L10 14 Z" fill="#2FA36B" />
              <Path d="M22 32 L29 39 L43 25" fill="none" stroke="#FFFFFF" strokeWidth={3.6} />
            </>
          ) : kind === "place" ? (
            <>
              <Path d="M8 50 L22 44 L40 50 L56 44 L56 58 L40 62 L22 56 L8 62 Z" fill="#CFE8DB" />
              <Path d="M32 4 C22 4 15 11 15 21 C15 33 32 48 32 48 C32 48 49 33 49 21 C49 11 42 4 32 4 Z" fill="#E5533D" />
              <Circle cx={32} cy={20} r={6} fill="#FFFFFF" />
            </>
          ) : kind === "weather" ? (
            <>
              <Circle cx={24} cy={22} r={11} fill="#FFC83D" />
              <Path d="M18 52 C10 52 8 44 13 40 C14 32 24 30 28 36 C32 28 46 30 46 40 C54 40 56 52 48 52 Z" fill="#CFE6F7" />
            </>
          ) : kind === "camera" ? (
            <>
              <Rect x={6} y={18} width={52} height={36} rx={7} fill="#3B8FD9" />
              <Path d="M22 18 L26 10 L38 10 L42 18" fill="#FFC83D" />
              <Circle cx={32} cy={36} r={11} fill="#FFFFFF" />
              <Circle cx={32} cy={36} r={5} fill="#1B1D1C" strokeWidth={0} />
            </>
          ) : kind === "report" ? (
            <>
              <Rect x={10} y={6} width={44} height={52} rx={6} fill="#FFFFFF" />
              <Rect x={18} y={36} width={6} height={14} fill="#5CC27F" />
              <Rect x={29} y={26} width={6} height={24} fill="#2FA36B" />
              <Rect x={40} y={18} width={6} height={32} fill="#FFC83D" />
              <Path d="M16 14 L34 14" fill="none" />
            </>
          ) : (
            <>
              <Rect x={10} y={6} width={44} height={52} rx={6} fill="#FFF3D1" />
              <Path d="M18 20 L46 20 M18 30 L46 30 M18 40 L36 40" fill="none" />
            </>
          )}
        </G>
      </Svg>
    </View>
  );
}
