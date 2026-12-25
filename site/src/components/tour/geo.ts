/**
 * Géographie de la visite guidée : un périmètre rizicole de la vallée du fleuve Sénégal
 * (secteur de Ross Béthio). Les parcelles et leurs exploitants sont fictifs ; seul le fond
 * satellite est réel.
 */

export type Crop = "riz" | "oignon" | "tomate";

export type DemoParcel = {
  id: string;
  agroid: string;
  owner: string;
  crop: Crop;
  hectares: number;
  /** Parcelle suivie par la visite. */
  featured?: boolean;
  /** Anneau du contour : [lon, lat], fermé. */
  ring: [number, number][];
};

export const CENTER: [number, number] = [-16.131, 16.2705];

/** Couleurs par culture, reprises de la carte du Web OS. */
export const CROP_COLOR: Record<Crop, string> = {
  riz: "#7fc286",
  oignon: "#e8aa17",
  tomate: "#e07a5f",
};

export const CROP_LABEL: Record<Crop, string> = { riz: "Riz", oignon: "Oignon", tomate: "Tomate" };

// À cette latitude : 100 m ≈ 0,000936° de longitude et 0,000904° de latitude.
const M_LON = 0.000936 / 100;
const M_LAT = 0.000904 / 100;
const ANGLE = (-8 * Math.PI) / 180; // les casiers suivent l'axe des canaux

function rect(cx: number, cy: number, w: number, h: number): [number, number][] {
  const pts: [number, number][] = [
    [-w / 2, -h / 2],
    [w / 2, -h / 2],
    [w / 2, h / 2],
    [-w / 2, h / 2],
  ];
  const ring = pts.map(([x, y]) => {
    const rx = x * Math.cos(ANGLE) - y * Math.sin(ANGLE);
    const ry = x * Math.sin(ANGLE) + y * Math.cos(ANGLE);
    return [CENTER[0] + (cx + rx) * M_LON, CENTER[1] + (cy + ry) * M_LAT] as [number, number];
  });
  const first = ring[0] ?? [0, 0];
  return [...ring, first];
}

const OWNERS = [
  "Ousmane Sow",
  "Fatou Gaye",
  "Ibrahima Diallo",
  "Mariama Ba",
  "Cheikh Fall",
  "Awa Sarr",
  "Modou Diop",
  "Khady Ndiaye",
  "Abdou Kane",
  "Seynabou Faye",
  "Lamine Ba",
  "Ndeye Thiam",
  "Pape Gueye",
  "Rokhaya Sy",
  "Babacar Mbaye",
];

const CODES =
  "3F8H2L6R 9C2D7T1M 5B6N8K4P 2H7Q4W9E 8L1R5Y3T 4J9S2D6F 6W3E8R1T 1Q5A7Z3X 7Y2U9I4O 2K8M3N6B 9P4L1K7J 5T6R2E8W 3D9F1G5H 8N2B6V4C 4X7Z1A9S".split(
    " ",
  );

/** Grille de casiers : 4 rangées de 4, avec un canal au milieu. */
export const PARCELS: DemoParcel[] = (() => {
  const out: DemoParcel[] = [];
  let k = 0;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const featured = row === 1 && col === 2;
      const w = 96 + ((row * 7 + col * 13) % 20);
      const h = 104 + ((row * 11 + col * 5) % 16);
      const cx = (col - 1.5) * 122 + (col >= 2 ? 18 : 0);
      const cy = (1.5 - row) * 128;
      const crop: Crop = featured
        ? "riz"
        : (row + col) % 5 === 3
          ? "oignon"
          : (row * col) % 7 === 4
            ? "tomate"
            : "riz";
      const code = featured ? "7K4M9X2Q" : (CODES[k] ?? "0A0A0A0A");
      out.push({
        id: `p${row}${col}`,
        agroid: `PAI-SN-${code}`,
        owner: featured ? "Aminata Ndiaye" : (OWNERS[k] ?? "Producteur"),
        crop,
        hectares: featured ? 1.12 : Math.round(((w * h) / 10000) * 100) / 100,
        featured,
        ring: rect(cx, cy, w, h),
      });
      if (!featured) k++;
    }
  }
  return out;
})();

export const FEATURED = PARCELS.find((p) => p.featured) ?? PARCELS[0];

export function centroid(ring: [number, number][]): [number, number] {
  const pts = ring.slice(0, -1);
  const lon = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const lat = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  return [lon, lat];
}
