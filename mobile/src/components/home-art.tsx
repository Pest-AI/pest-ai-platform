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
  | "call"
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
  | "vegetation"
  | "idcard"
  | "language";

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
          ) : kind === "call" ? (
            <>
              {/* Combiné de téléphone, avec un appel qui part et un qui arrive : l'aide de l'agent. */}
              <G transform="translate(3 15) scale(1.95)" strokeWidth={1.25}>
                <Path
                  d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"
                  fill="#2FA36B"
                />
              </G>
              <Rect x={36} y={3} width={25} height={25} rx={8} fill="#FFFFFF" />
              <Path d="M41 17 L50 8 M44.5 8 L50 8 L50 13.5" fill="none" stroke="#00623A" strokeWidth={2.6} />
              <Path d="M56 14 L47 23 M47 17.5 L47 23 L52.5 23" fill="none" stroke="#E0A200" strokeWidth={2.6} />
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
          ) : kind === "idcard" ? (
            <>
              <Rect x={4} y={14} width={56} height={38} rx={7} fill="#FFFFFF" />
              <Circle cx={20} cy={30} r={6} fill="#FFC83D" />
              <Path d="M11 44 C11 37 29 37 29 44 Z" fill="#2FA36B" />
              <Path d="M36 26 L52 26 M36 34 L52 34 M36 42 L46 42" fill="none" />
            </>
          ) : kind === "language" ? (
            <>
              <Path d="M6 12 L40 12 C43 12 44 13 44 16 L44 34 C44 37 43 38 40 38 L20 38 L10 46 L12 38 L10 38 C7 38 6 37 6 34 Z" fill="#2FA36B" />
              <Path d="M26 24 L58 24 L58 46 L54 46 L56 54 L46 46 L26 46 Z" fill="#FFC83D" />
              <Path d="M34 32 L50 32 M34 39 L46 39" fill="none" />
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

export type CropArtKind = "rice" | "onion" | "tomato" | "maize" | "chili" | "cabbage" | "potato" | "okra" | "sweet_potato";

/** Illustrations des cultures (tuiles de l'enrôlement) : même trait que les raccourcis. */
export function CropArt({ kind, size = 40 }: { kind: CropArtKind; size?: number }) {
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 64 64" {...hidden}>
        <G stroke={INK} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round">
          {kind === "rice" ? (
            <>
              <Path d="M32 60 C32 44 30 30 24 14" fill="none" />
              <Path d="M32 60 C33 46 38 34 46 24" fill="none" />
              {[
                [24, 14],
                [22, 22],
                [27, 20],
                [25, 29],
                [30, 27],
              ].map(([x, y], i) => (
                <Path key={`a${i}`} d={`M${x} ${y} c-4 -2 -5 -7 -2 -9 c3 2 4 6 2 9 z`} fill="#F2C94C" />
              ))}
              {[
                [46, 24],
                [42, 30],
                [47, 32],
                [40, 38],
              ].map(([x, y], i) => (
                <Path key={`b${i}`} d={`M${x} ${y} c4 -2 5 -7 2 -9 c-3 2 -4 6 -2 9 z`} fill="#F2C94C" />
              ))}
              <Path d="M32 60 C26 52 16 50 10 52 C16 46 26 48 32 56" fill="#5CC27F" />
            </>
          ) : kind === "onion" ? (
            <>
              <Path d="M32 22 C16 26 12 38 16 48 C20 56 44 56 48 48 C52 38 48 26 32 22 Z" fill="#A45FBF" />
              <Path d="M32 24 C26 32 26 46 30 55 M32 24 C38 32 38 46 34 55" fill="none" stroke="#7B3F94" strokeWidth={1.8} />
              <Path d="M30 22 C28 14 24 8 20 4 M32 22 C32 14 33 8 36 3 M34 22 C37 16 41 12 45 10" fill="none" stroke="#2FA36B" strokeWidth={3} />
              <Path d="M26 56 L24 60 M32 56 L32 61 M38 56 L40 60" fill="none" />
            </>
          ) : kind === "tomato" ? (
            <>
              <Circle cx={32} cy={37} r={21} fill="#E5533D" />
              <Path d="M22 30 C24 26 28 24 31 24" fill="none" stroke="#FFFFFF" strokeWidth={3} />
              <Path d="M32 18 L28 12 M32 18 L24 20 M32 18 L40 20 M32 18 L36 12" fill="none" stroke="#2FA36B" strokeWidth={3.2} />
              <Path d="M32 18 L32 8" fill="none" stroke="#2F7A3E" strokeWidth={2.6} />
            </>
          ) : kind === "maize" ? (
            <>
              <Path d="M32 8 C42 12 44 26 42 40 C40 50 36 56 32 58 C28 56 24 50 22 40 C20 26 22 12 32 8 Z" fill="#FFC83D" />
              <Path d="M25 20 L39 20 M23 28 L41 28 M23 36 L41 36 M25 44 L39 44 M32 10 L32 56" fill="none" stroke="#D9A000" strokeWidth={1.6} />
              <Path d="M32 60 C24 54 14 44 12 26 C20 32 26 42 30 52" fill="#5CC27F" />
              <Path d="M32 60 C40 54 50 44 52 26 C44 32 38 42 34 52" fill="#2FA36B" />
            </>
          ) : kind === "chili" ? (
            <>
              <Path d="M20 18 C30 20 34 30 36 40 C38 50 46 56 54 58 C40 62 26 56 20 44 C16 36 16 26 20 18 Z" fill="#D9482B" />
              <Path d="M23 26 C24 34 26 40 30 46" fill="none" stroke="#FFFFFF" strokeWidth={2.6} />
              <Path d="M20 18 C18 14 20 10 24 9 C26 12 26 16 24 19 Z" fill="#2FA36B" />
              <Path d="M22 10 C22 6 26 4 30 4" fill="none" stroke="#2F7A3E" strokeWidth={2.6} />
            </>
          ) : kind === "cabbage" ? (
            <>
              <Circle cx={32} cy={36} r={22} fill="#8CC26A" />
              <Path d="M32 16 C24 24 22 40 28 56 M32 16 C40 24 42 40 36 56 M14 32 C22 30 28 34 32 40 M50 32 C42 30 36 34 32 40" fill="none" stroke="#4E8F3A" strokeWidth={1.8} />
            </>
          ) : kind === "potato" ? (
            <>
              <Path d="M14 30 C14 18 30 12 42 16 C54 20 56 36 50 46 C44 56 24 58 16 48 C12 42 14 36 14 30 Z" fill="#C9955C" />
              <Circle cx={26} cy={28} r={1.8} fill={INK} strokeWidth={0} />
              <Circle cx={40} cy={26} r={1.8} fill={INK} strokeWidth={0} />
              <Circle cx={34} cy={42} r={1.8} fill={INK} strokeWidth={0} />
              <Circle cx={22} cy={42} r={1.5} fill={INK} strokeWidth={0} />
            </>
          ) : kind === "okra" ? (
            <>
              <Path d="M24 14 C34 18 46 34 52 56 C42 52 26 38 20 22 C19 18 21 15 24 14 Z" fill="#5CC27F" />
              <Path d="M24 16 C32 28 42 42 50 54" fill="none" stroke="#2F7A3E" strokeWidth={1.8} />
              <Path d="M22 14 C20 10 18 7 15 6" fill="none" stroke="#2F7A3E" strokeWidth={3} />
            </>
          ) : (
            <>
              <Path d="M10 36 C14 22 34 16 48 22 C58 26 58 38 50 44 C40 52 18 52 12 44 C10 42 9 39 10 36 Z" fill="#B5527A" />
              <Path d="M20 34 C28 30 38 30 46 32" fill="none" stroke="#E7A3BE" strokeWidth={2.4} />
              <Path d="M48 22 C50 16 54 12 58 10" fill="none" stroke="#2F7A3E" strokeWidth={3} />
            </>
          )}
        </G>
      </Svg>
    </View>
  );
}

/** Tuile d'enrôlement : une illustration de culture à la place d'une icône Lucide. */
export function cropIcon(kind: CropArtKind) {
  function CropIcon({ size = 24 }: { size?: number; color?: string; strokeWidth?: number }) {
    return <CropArt kind={kind} size={size} />;
  }
  CropIcon.displayName = `CropIcon(${kind})`;
  return CropIcon;
}

/**
 * Marcheur (relevé du contour) : un personnage qui marche, en SVG (24 × 24, trait blanc),
 * réutilisé par l'aperçu vectoriel et par le repère de la carte satellite.
 */
export const WALKER_PATHS = {
  head: { cx: 13.5, cy: 4.2, r: 2.3 },
  hat: "M10.6 3.1 L16.4 3.1",
  body: "M12.8 7.4 L10.6 13.6",
  arms: "M12.2 9.4 L15.8 11.6 M12.2 9.4 L8.6 11.2",
  legs: "M10.6 13.6 L13.6 17.2 L13.4 21.2 M10.6 13.6 L8.4 17.4 L5.8 20.2",
} as const;

export type StepArtKind =
  | "river_canal"
  | "borehole"
  | "well"
  | "pond"
  | "network"
  | "rain"
  | "other"
  | "unknown"
  | "owner_self"
  | "owner_other"
  | "rental"
  | "sharecropping"
  | "loan"
  | "manual"
  | "probe"
  | "scan";

/** Illustrations des étapes de l'enrôlement (eau, foncier, mesure) et du menu « + ». */
export function StepArt({ kind, size = 40 }: { kind: StepArtKind; size?: number }) {
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 64 64" {...hidden}>
        <G stroke={INK} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round">
          {kind === "river_canal" ? (
            <>
              <Path d="M4 20 L60 20 L60 50 L4 50 Z" fill="#CFE8DB" strokeWidth={0} />
              <Path d="M4 26 C12 20 20 32 28 26 C36 20 44 32 52 26 C56 23 58 24 60 25 L60 44 C52 38 44 50 36 44 C28 38 20 50 12 44 C8 41 6 42 4 43 Z" fill="#5BB8F0" />
              <Path d="M12 34 C16 31 20 37 24 34 M36 34 C40 31 44 37 48 34" fill="none" stroke="#FFFFFF" strokeWidth={2.4} />
            </>
          ) : kind === "borehole" ? (
            <>
              <Rect x={26} y={6} width={12} height={40} rx={3} fill="#9AA7A0" />
              <Path d="M38 14 L52 14 L52 22" fill="none" strokeWidth={3} />
              <Path d="M52 22 C52 26 48 30 48 30 C48 30 56 26 52 22" fill="#5BB8F0" />
              <Rect x={14} y={44} width={36} height={12} rx={4} fill="#2FA36B" />
              <Path d="M20 30 L26 30 M20 24 L26 24" fill="none" />
            </>
          ) : kind === "well" ? (
            <>
              <Path d="M10 30 L54 30 L50 58 L14 58 Z" fill="#C9955C" />
              <Path d="M14 40 L50 40 M13 50 L51 50" fill="none" stroke="#8D6E63" strokeWidth={1.8} />
              <Path d="M14 30 L14 10 M50 30 L50 10 M10 10 L54 10" fill="none" strokeWidth={3} />
              <Path d="M32 10 L32 18" fill="none" />
              <Path d="M26 18 L38 18 L36 28 L28 28 Z" fill="#5BB8F0" />
            </>
          ) : kind === "pond" ? (
            <>
              <Path d="M8 38 C8 28 22 24 34 26 C48 28 58 32 56 42 C54 52 36 56 22 54 C12 52 8 46 8 38 Z" fill="#5BB8F0" />
              <Path d="M20 38 C24 35 28 41 32 38" fill="none" stroke="#FFFFFF" strokeWidth={2.4} />
              <Path d="M48 28 L48 12 M44 28 L42 16 M52 28 L55 17" fill="none" stroke="#2F7A3E" strokeWidth={2.6} />
            </>
          ) : kind === "network" ? (
            <>
              <Path d="M8 16 L34 16 C42 16 46 20 46 28 L46 32" fill="none" strokeWidth={6} stroke="#9AA7A0" />
              <Path d="M8 16 L34 16 C42 16 46 20 46 28 L46 32" fill="none" strokeWidth={2} />
              <Rect x={40} y={32} width={12} height={6} rx={2} fill="#2FA36B" />
              <Rect x={20} y={8} width={10} height={6} rx={2} fill="#FFC83D" />
              <Path d="M46 44 C46 44 40 52 40 55 C40 58 43 60 46 60 C49 60 52 58 52 55 C52 52 46 44 46 44 Z" fill="#5BB8F0" />
            </>
          ) : kind === "rain" ? (
            <>
              <Path d="M16 36 C8 36 6 26 13 22 C14 12 26 10 30 17 C34 8 50 10 50 22 C58 22 60 36 50 36 Z" fill="#CFE6F7" />
              <Path d="M20 44 L17 52 M32 44 L29 52 M44 44 L41 52" fill="none" stroke="#3B8FD9" strokeWidth={3} />
            </>
          ) : kind === "other" ? (
            <>
              <Circle cx={18} cy={32} r={6} fill="#2FA36B" />
              <Circle cx={32} cy={32} r={6} fill="#FFC83D" />
              <Circle cx={46} cy={32} r={6} fill="#5BB8F0" />
            </>
          ) : kind === "unknown" ? (
            <>
              <Circle cx={32} cy={32} r={24} fill="#EDF1EE" />
              <Path d="M24 26 C24 18 40 18 40 26 C40 32 32 32 32 38" fill="none" strokeWidth={3.4} />
              <Circle cx={32} cy={46} r={2.4} fill={INK} strokeWidth={0} />
            </>
          ) : kind === "owner_self" ? (
            <>
              <Path d="M10 58 C10 44 20 38 32 38 C44 38 54 44 54 58 Z" fill="#2FA36B" />
              <Circle cx={32} cy={24} r={11} fill="#C68A5C" />
              <Path d="M14 17 C20 15 44 15 50 17 L44 12 C40 6 24 6 20 12 Z" fill="#FFC83D" />
            </>
          ) : kind === "owner_other" ? (
            <>
              <Path d="M4 58 C4 46 12 40 22 40 C32 40 40 46 40 58 Z" fill="#3B8FD9" />
              <Circle cx={22} cy={28} r={9} fill="#F2C9A0" />
              <Path d="M26 58 C26 46 34 40 44 40 C54 40 60 46 60 58 Z" fill="#2FA36B" />
              <Circle cx={44} cy={26} r={9} fill="#C68A5C" />
              <Path d="M34 20 C38 18 50 18 54 20 L50 16 C47 12 41 12 38 16 Z" fill="#FFC83D" />
            </>
          ) : kind === "rental" ? (
            <>
              <Rect x={6} y={18} width={44} height={28} rx={5} fill="#8CC26A" />
              <Circle cx={28} cy={32} r={7} fill="#FFFFFF" />
              <Circle cx={46} cy={44} r={12} fill="#FFC83D" />
              <Path d="M46 38 L46 50 M42 41 C42 39 50 39 50 42 C50 45 42 43 42 46 C42 49 50 49 50 47" fill="none" strokeWidth={1.8} />
            </>
          ) : kind === "sharecropping" ? (
            <>
              <Path d="M12 24 C12 18 20 14 24 14 L40 14 C44 14 52 18 52 24 L54 50 C54 56 48 58 44 58 L20 58 C16 58 10 56 10 50 Z" fill="#E9CF7A" />
              <Path d="M32 14 L32 58" fill="none" strokeDasharray="4 4" />
              <Path d="M20 30 C20 26 24 24 26 26 M40 30 C40 26 44 24 46 26" fill="none" stroke="#B9830A" />
            </>
          ) : kind === "loan" ? (
            <>
              <Path d="M4 34 L16 24 L28 30 L36 30 C40 30 40 36 36 36 L28 36" fill="#F2C9A0" />
              <Path d="M60 34 L48 24 L40 26 L28 36 C26 38 28 42 32 40 L40 36 L48 40 L60 40 Z" fill="#C68A5C" />
              <Path d="M4 34 L4 44 M60 34 L60 44" fill="none" strokeWidth={3} />
            </>
          ) : kind === "manual" ? (
            <>
              <Rect x={10} y={8} width={36} height={48} rx={5} fill="#FFFFFF" />
              <Path d="M18 20 L38 20 M18 30 L38 30 M18 40 L30 40" fill="none" />
              <Path d="M40 44 L54 30 L58 34 L44 48 L38 50 Z" fill="#FFC83D" />
            </>
          ) : kind === "probe" ? (
            <>
              <Rect x={20} y={6} width={24} height={20} rx={5} fill="#2FA36B" />
              <Rect x={25} y={11} width={14} height={8} rx={2} fill="#CFE8DB" />
              <Path d="M28 26 L28 56 M36 26 L36 56" fill="none" strokeWidth={3} stroke="#9AA7A0" />
              <Path d="M6 48 L58 48" fill="none" stroke="#B7814F" strokeWidth={3} />
            </>
          ) : (
            <>
              <Rect x={16} y={4} width={32} height={56} rx={7} fill="#1B1D1C" />
              <Rect x={20} y={10} width={24} height={40} rx={3} fill="#FFFFFF" />
              <Path d="M24 16 L29 16 L29 21 L24 21 Z M35 16 L40 16 L40 21 L35 21 Z M24 39 L29 39 L29 44 L24 44 Z" fill="#00623A" strokeWidth={1.4} />
              <Path d="M34 38 L40 38 L40 44 M34 44 L36 44" fill="none" stroke="#00623A" strokeWidth={2} />
              <Path d="M18 30 L46 30" fill="none" stroke="#E5533D" strokeWidth={2.4} />
            </>
          )}
        </G>
      </Svg>
    </View>
  );
}

/** Tuile d'enrôlement : une illustration d'étape à la place d'une icône Lucide. */
export function stepIcon(kind: StepArtKind) {
  function StepIcon({ size = 24 }: { size?: number; color?: string; strokeWidth?: number }) {
    return <StepArt kind={kind} size={size} />;
  }
  StepIcon.displayName = `StepIcon(${kind})`;
  return StepIcon;
}

export type PartArtKind = "leaf" | "stem" | "root" | "flower";

/** Parties de la plante photographiées (app producteur, 2027) : même trait que les raccourcis. */
export function PartArt({ kind, size = 40 }: { kind: PartArtKind; size?: number }) {
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 64 64" {...hidden}>
        <G stroke={INK} strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round">
          {kind === "leaf" ? (
            <>
              <Path d="M12 52 C10 30 26 12 54 10 C54 38 38 54 12 52 Z" fill="#5CC27F" />
              <Path d="M12 52 C24 40 34 30 46 18 M24 40 L22 30 M32 32 L38 34 M36 26 L34 20" fill="none" />
              <Circle cx={40} cy={36} r={3.5} fill="#C9742F" />
              <Circle cx={28} cy={24} r={2.5} fill="#C9742F" />
            </>
          ) : kind === "stem" ? (
            <>
              <Path d="M32 60 L32 8" fill="none" stroke="#2F7A3E" strokeWidth={5} />
              <Path d="M32 60 L32 8" fill="none" />
              <Path d="M32 24 C22 24 16 18 15 10 C25 10 32 15 32 24 Z" fill="#5CC27F" />
              <Path d="M32 38 C42 38 48 32 49 24 C39 24 32 29 32 38 Z" fill="#2FA36B" />
              <Rect x={26} y={44} width={12} height={6} rx={3} fill="#C9742F" />
            </>
          ) : kind === "root" ? (
            <>
              <Path d="M6 26 L58 26 L58 60 L6 60 Z" fill="#B7814F" />
              <Path d="M32 26 L32 6" fill="none" />
              <Path d="M32 16 C24 16 19 11 18 4 C26 4 32 9 32 16 Z" fill="#5CC27F" />
              <Path d="M32 26 C32 38 26 44 20 54 M32 30 C34 40 40 46 46 52 M32 34 L32 56 M26 44 L18 46 M38 44 L48 42" fill="none" stroke="#FFF3DA" strokeWidth={2.8} />
            </>
          ) : (
            <>
              <Path d="M32 60 L32 34" fill="none" stroke="#2F7A3E" strokeWidth={4} />
              <Path d="M32 48 C24 48 19 44 18 38 C26 38 32 42 32 48 Z" fill="#5CC27F" />
              <Circle cx={32} cy={14} r={9} fill="#FFC83D" />
              <Circle cx={20} cy={24} r={9} fill="#FFC83D" />
              <Circle cx={44} cy={24} r={9} fill="#FFC83D" />
              <Circle cx={25} cy={36} r={8} fill="#FFC83D" />
              <Circle cx={39} cy={36} r={8} fill="#FFC83D" />
              <Circle cx={32} cy={26} r={6} fill="#E8875A" />
            </>
          )}
        </G>
      </Svg>
    </View>
  );
}

/** Sujets des demandes d'aide (app producteur, 2027). */
export function TopicArt({ topic, size = 40 }: { topic: string; size?: number }) {
  if (topic === "plant" || topic === "diagnostic") return <ShortcutArt kind="diag" size={size} />;
  if (topic === "water") return <FieldArt kind="water" size={size} />;
  if (topic === "harvest") return <ShortcutArt kind="weigh" size={size} />;
  if (topic !== "inputs") return <FieldArt kind="notes" size={size} />;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 64 64" {...hidden}>
        <G stroke={INK} strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round">
          <Path d="M18 14 L46 14 L50 58 L14 58 Z" fill="#E9CF7A" />
          <Path d="M18 14 C22 8 42 8 46 14" fill="#D9B85A" />
          <Path d="M24 14 L26 20 L30 14 L34 20 L38 14 L40 20" fill="none" />
          <Path d="M32 50 L32 32" fill="none" stroke="#2F7A3E" strokeWidth={3} />
          <Path d="M32 38 C25 38 21 34 20 28 C27 28 32 32 32 38 Z" fill="#5CC27F" />
          <Path d="M32 34 C38 34 43 30 44 24 C37 24 32 28 32 34 Z" fill="#2FA36B" />
        </G>
      </Svg>
    </View>
  );
}
