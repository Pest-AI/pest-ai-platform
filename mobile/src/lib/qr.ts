/**
 * QR code de l'AgroID (J19). Contenu : le lien de la parcelle dans l'app terrain
 * (https://terrain.pestai.africa/a/PAI-SN-XXXXXXXX). Un téléphone ordinaire ouvre le lien ;
 * l'app terrain lit aussi un AgroID seul. Correction d'erreur M (≈ 15 %) : lisible sur une
 * fiche plastifiée un peu abîmée.
 */
import qrcode from "qrcode-generator";

export const TERRAIN_BASE = "https://terrain.pestai.africa";

export function agroidUrl(agroid: string): string {
  return `${TERRAIN_BASE}/a/${agroid}`;
}

/**
 * Matrice de modules (true = noir). Niveau M par défaut ; H (≈ 30 %) pour le QR de marque,
 * dont le centre est couvert par le logo PEST AI.
 */
export function qrMatrix(text: string, level: "M" | "H" = "M"): boolean[][] {
  const qr = qrcode(0, level);
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => qr.isDark(r, c)));
}

/** Chemin SVG des modules noirs (un rectangle par série horizontale), marge de 4 modules. */
export function qrPath(matrix: boolean[][], margin = 4, skip?: (x: number, y: number) => boolean): { size: number; d: string } {
  const n = matrix.length;
  let d = "";
  matrix.forEach((row, y) => {
    let x = 0;
    while (x < n) {
      if (!row[x] || skip?.(x, y)) {
        x++;
        continue;
      }
      const start = x;
      while (x < n && row[x] && !skip?.(x, y)) x++;
      d += `M${start + margin} ${y + margin}h${x - start}v1h${start - x}z`;
    }
  });
  return { size: n + 2 * margin, d };
}

/** Les trois carrés de repérage (7 × 7 modules) : dessinés à part sur le QR de marque. */
export function inFinder(x: number, y: number, n: number): boolean {
  const near = (v: number) => v < 7;
  const far = (v: number) => v >= n - 7;
  return (near(x) && near(y)) || (far(x) && near(y)) || (near(x) && far(y));
}

/** AgroID trouvé dans un texte scanné (lien, AgroID seul, espaces ou tirets libres). */
export function agroidFromText(text: string): string | null {
  const m = /PAI[\s-]?([A-Z]{2})[\s-]?([0-9A-HJKMNP-TV-Z]{8})/i.exec(text.toUpperCase());
  return m ? `PAI-${m[1]}-${m[2]}` : null;
}
