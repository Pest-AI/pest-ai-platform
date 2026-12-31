/**
 * QR code AgroID aux couleurs de PEST AI : modules vert émeraude sur blanc (contraste fort,
 * lisible par tous les téléphones), carrés de repérage arrondis, logo PEST AI au centre.
 * Correction d'erreur H (≈ 30 %) : le logo couvre moins de 6 % de la surface. Arrondi léger
 * (1 module) : un arrondi plus fort n'est plus lu par tous les lecteurs (vérifié avec OpenCV et zbar).
 */
import { Image, View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";

import { inFinder, qrMatrix, qrPath } from "@/lib/qr";
import { colors } from "@/theme";

const MARGIN = 2;

export function BrandQr({ value, size = 220, label }: { value: string; size?: number; label: string }) {
  const matrix = qrMatrix(value, "H");
  const n = matrix.length;
  const { size: total, d } = qrPath(matrix, MARGIN, (x, y) => inFinder(x, y, n));
  const finders: [number, number][] = [
    [0, 0],
    [n - 7, 0],
    [0, n - 7],
  ];
  const logo = Math.round(size * 0.22);
  return (
    <View style={{ width: size, height: size }} accessibilityRole="image" accessibilityLabel={label}>
      <Svg width={size} height={size} viewBox={`0 0 ${total} ${total}`}>
        <Rect width={total} height={total} fill="#fff" />
        <Path d={d} fill={colors.forest} />
        {finders.map(([x, y]) => (
          <Path
            key={`${x}-${y}`}
            fillRule="evenodd"
            fill={colors.forest}
            d={`${roundRect(x + MARGIN, y + MARGIN, 7, 7, 1)} ${roundRect(x + MARGIN + 1, y + MARGIN + 1, 5, 5, 0.6)}`}
          />
        ))}
        {finders.map(([x, y]) => (
          <Path key={`c${x}-${y}`} fill={colors.forest} d={roundRect(x + MARGIN + 2, y + MARGIN + 2, 3, 3, 0.4)} />
        ))}
      </Svg>
      <View
        style={{
          position: "absolute",
          left: (size - logo) / 2,
          top: (size - logo) / 2,
          width: logo,
          height: logo,
          borderRadius: logo * 0.26,
          backgroundColor: "#fff",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Image source={require("../../assets/brand/pest-ai-mark.png")} style={{ width: logo * 0.66, height: logo * 0.73 }} resizeMode="contain" accessible={false} />
      </View>
    </View>
  );
}

/** Chemin d'un rectangle arrondi (sens horaire), pour les carrés de repérage. */
function roundRect(x: number, y: number, w: number, h: number, r: number): string {
  return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
}
