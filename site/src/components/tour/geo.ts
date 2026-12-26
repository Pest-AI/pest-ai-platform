/**
 * Données de la démonstration de l'accueil : un périmètre irrigué de la vallée du fleuve
 * Sénégal (secteur de Ross Béthio), en riz, tomate et oignon. Parcelles, exploitants et chiffres fictifs ; seul le fond
 * satellite est réel.
 */

export type Crop = "riz" | "oignon" | "tomate";
/** Couches de la carte, comme dans le Web OS. */
export type Layer = "avancement" | "cultures" | "statut";
export type Progress = "ok" | "late" | "diag" | "none";

export type DemoParcel = {
  id: string;
  agroid: string;
  casier: string;
  owner: string;
  phone: string;
  crop: Crop;
  variety: string;
  hectares: number;
  progress: Progress;
  /** Statut de l'AgroID. */
  verified: boolean;
  stage: string;
  lastVisit: string;
  expectedYield: number;
  completeness: number;
  /** Parcelle d'Aminata, mise en avant. */
  featured?: boolean;
  /** Anneau du contour : [lon, lat], fermé. */
  ring: [number, number][];
};

export const CENTER: [number, number] = [-16.131, 16.2705];

export const CROP_COLOR: Record<Crop, string> = {
  riz: "#3a9442",
  oignon: "#e8aa17",
  tomate: "#e07a5f",
};
export const CROP_LABEL: Record<Crop, string> = { riz: "Riz", oignon: "Oignon", tomate: "Tomate" };

/** Légende « Avancement » du Web OS. */
export const PROGRESS: Record<Progress, { label: string; color: string }> = {
  ok: { label: "À jour", color: "#3a9442" },
  late: { label: "Étape en retard", color: "#e8aa17" },
  diag: { label: "Diagnostic ouvert", color: "#dc2626" },
  none: { label: "Sans cycle", color: "#9aa7a0" },
};

export const STATUS: Record<"yes" | "no", { label: string; color: string }> = {
  yes: { label: "AgroID vérifié", color: "#3a9442" },
  no: { label: "À vérifier", color: "#e8aa17" },
};

export function colorOf(p: DemoParcel, layer: Layer): string {
  if (layer === "cultures") return CROP_COLOR[p.crop];
  if (layer === "statut") return (p.verified ? STATUS.yes : STATUS.no).color;
  return PROGRESS[p.progress].color;
}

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
  return [...ring, ring[0] ?? [0, 0]];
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
  "Aïssatou Diaw",
  "Mamadou Sall",
  "Coumba Ly",
  "Alioune Ndao",
  "Bineta Cissé",
  "Samba Dia",
  "Maimouna Niang",
  "Ousseynou Ka",
];
const CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const STAGES = ["Repiquage", "Entretien", "Montaison", "Épiaison"];
const ROWS = 4;
const COLS = 6;

function code(seed: number) {
  let s = "";
  let x = seed * 9301 + 49297;
  for (let i = 0; i < 8; i++) {
    x = (x * 233280 + 12345) % 2147483647;
    s += CHARS[x % CHARS.length];
  }
  return s;
}

export const PARCELS: DemoParcel[] = (() => {
  const out: DemoParcel[] = [];
  let k = 0;
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const featured = row === 1 && col === 3;
      const n = row * COLS + col;
      const w = 92 + ((row * 7 + col * 13) % 22);
      const h = 100 + ((row * 11 + col * 5) % 18);
      const cx = (col - (COLS - 1) / 2) * 120 + (col >= COLS / 2 ? 22 : -22);
      const cy = ((ROWS - 1) / 2 - row) * 126;
      const crop: Crop = featured
        ? "tomate"
        : n % 7 === 3
          ? "oignon"
          : n % 5 === 2
            ? "tomate"
            : "riz";
      const progress: Progress = featured
        ? "diag"
        : n % 9 === 4
          ? "late"
          : n % 13 === 10
            ? "diag"
            : n % 8 === 7
              ? "none"
              : "ok";
      out.push({
        id: `p${n}`,
        agroid: featured ? "PAI-SN-CYDQW5EZ" : `PAI-SN-${code(n + 3)}`,
        casier: featured ? "C5" : `${"ABCD"[row] ?? "A"}${col + 1}`,
        owner: featured ? "Aminata Tall" : (OWNERS[k] ?? "Producteur"),
        phone: `77 ${310 + n * 7} ${String(10 + n * 3).slice(-2)} ${String(40 + n).slice(-2)}`,
        crop,
        variety:
          crop === "riz"
            ? n % 2
              ? "Sahel 108"
              : "Sahel 134"
            : crop === "oignon"
              ? "Violet de Galmi"
              : "Mongal",
        hectares: featured ? 1.4 : Math.round(((w * h) / 10000) * 100) / 100,
        progress,
        verified: featured || n % 6 !== 5,
        stage: featured
          ? "Floraison"
          : progress === "none"
            ? "Aucun cycle"
            : (STAGES[n % STAGES.length] ?? "Entretien"),
        lastVisit: `${(n % 9) + 2} déc.`,
        expectedYield:
          crop === "riz" ? 5.4 + (n % 6) / 10 : crop === "oignon" ? 22 + (n % 5) : 28 + (n % 4),
        completeness: featured ? 86 : 43 + ((n * 17) % 50),
        featured,
        ring: rect(cx, cy, w, h),
      });
      if (!featured) k++;
    }
  }
  return out;
})();

export const FEATURED: DemoParcel = PARCELS.find((p) => p.featured) ?? (PARCELS[0] as DemoParcel);

export const byId = (id: string | null) => PARCELS.find((p) => p.id === id) ?? null;

export function centroid(ring: [number, number][]): [number, number] {
  const pts = ring.slice(0, -1);
  const lon = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const lat = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  return [lon, lat];
}

export const TOTAL_HA = PARCELS.reduce((s, p) => s + p.hectares, 0);
export const fmt = (n: number, d = 1) =>
  n.toLocaleString("fr-FR", { maximumFractionDigits: d, minimumFractionDigits: d });
