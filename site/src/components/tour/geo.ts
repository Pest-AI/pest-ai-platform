/**
 * Données de la démonstration de l'accueil : un périmètre irrigué de la vallée du fleuve
 * Sénégal (Ross Béthio), en riz, tomate et oignon. Les contours suivent de vrais casiers irrigués,
 * tracés sur l'imagerie Esri ; exploitants, AgroID, cultures, surfaces et chiffres sont fictifs.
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

/** Centre du bloc de casiers. */
export const CENTER: [number, number] = [-16.148098, 16.283236];

export const CROP_COLOR: Record<Crop, string> = {
  riz: "#3a9442",
  oignon: "#8b5cf6",
  tomate: "#d64545",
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

/**
 * Casiers réels du bloc situé entre la piste et le canal, au nord-ouest de Ross Béthio : sommets
 * [lon, lat] relevés à l'intérieur des diguettes sur Esri World Imagery (niveau 17, déc. 2026).
 * L'ordre compte : la position donne l'identifiant et les données fictives de chaque parcelle.
 */
const FIELDS: [number, number][][] = [
  [
    [-16.150987, 16.284896],
    [-16.150318, 16.285072],
    [-16.150146, 16.284586],
    [-16.1509, 16.284348],
  ],
  [
    [-16.150275, 16.285052],
    [-16.149607, 16.285165],
    [-16.149294, 16.284607],
    [-16.149801, 16.284659],
    [-16.150124, 16.284586],
  ],
  [
    [-16.150857, 16.284286],
    [-16.150361, 16.284462],
    [-16.150178, 16.283934],
    [-16.150782, 16.283924],
  ],
  [
    [-16.150307, 16.284483],
    [-16.149822, 16.284607],
    [-16.149585, 16.283883],
    [-16.150146, 16.283924],
  ],
  [
    [-16.149779, 16.284586],
    [-16.149273, 16.284555],
    [-16.148895, 16.283852],
    [-16.149542, 16.283872],
  ],
  [
    [-16.147084, 16.283707],
    [-16.146513, 16.283872],
    [-16.146276, 16.283335],
    [-16.14689, 16.283148],
  ],
  [
    [-16.151504, 16.284028],
    [-16.150933, 16.284286],
    [-16.150803, 16.283924],
    [-16.151364, 16.283728],
  ],
  [
    [-16.151644, 16.283562],
    [-16.150793, 16.283852],
    [-16.150663, 16.283448],
    [-16.15159, 16.283169],
  ],
  [
    [-16.150696, 16.283862],
    [-16.150146, 16.283841],
    [-16.149962, 16.283304],
    [-16.150448, 16.2832],
  ],
  [
    [-16.149262, 16.2829],
    [-16.148529, 16.283076],
    [-16.148162, 16.282331],
    [-16.149014, 16.282217],
  ],
  [
    [-16.150103, 16.283841],
    [-16.149553, 16.28381],
    [-16.149316, 16.283024],
    [-16.149812, 16.282931],
    [-16.14993, 16.283304],
  ],
  [
    [-16.14951, 16.2838],
    [-16.148863, 16.28379],
    [-16.14854, 16.283159],
    [-16.149273, 16.283045],
  ],
  [
    [-16.151019, 16.282704],
    [-16.150372, 16.282776],
    [-16.150113, 16.282073],
    [-16.150879, 16.282062],
  ],
  [
    [-16.150297, 16.282745],
    [-16.149833, 16.282838],
    [-16.149585, 16.282176],
    [-16.150081, 16.282073],
  ],
  [
    [-16.14979, 16.282828],
    [-16.149316, 16.2829],
    [-16.149057, 16.282248],
    [-16.149531, 16.282166],
  ],
  [
    [-16.148184, 16.282704],
    [-16.147882, 16.282776],
    [-16.147785, 16.282455],
    [-16.147623, 16.282],
    [-16.147462, 16.2817],
    [-16.14771, 16.281576],
  ],
  [
    [-16.147828, 16.282786],
    [-16.147365, 16.28291],
    [-16.146955, 16.281855],
    [-16.147408, 16.281711],
    [-16.147548, 16.281979],
    [-16.14771, 16.282455],
  ],
  [
    [-16.146836, 16.283076],
    [-16.146254, 16.283231],
    [-16.146082, 16.282838],
    [-16.146729, 16.282631],
  ],
  [
    [-16.150836, 16.28199],
    [-16.150103, 16.282011],
    [-16.149887, 16.281431],
    [-16.150254, 16.281504],
    [-16.150771, 16.281586],
  ],
  [
    [-16.150049, 16.282011],
    [-16.149542, 16.282052],
    [-16.149316, 16.281349],
    [-16.149768, 16.281307],
    [-16.149865, 16.281421],
  ],
  [
    [-16.149499, 16.282062],
    [-16.149046, 16.282124],
    [-16.148798, 16.281421],
    [-16.149273, 16.281328],
  ],
  [
    [-16.148992, 16.282114],
    [-16.148615, 16.282176],
    [-16.148324, 16.281483],
    [-16.148755, 16.2814],
  ],
  [
    [-16.148561, 16.282176],
    [-16.148141, 16.282269],
    [-16.147817, 16.281555],
    [-16.148292, 16.281473],
  ],
  [
    [-16.146707, 16.28259],
    [-16.146049, 16.282797],
    [-16.145812, 16.282217],
    [-16.146524, 16.28199],
  ],
  [
    [-16.146211, 16.283241],
    [-16.145629, 16.283438],
    [-16.14551, 16.283045],
    [-16.146006, 16.282848],
  ],
  [
    [-16.145597, 16.283459],
    [-16.144982, 16.283676],
    [-16.144756, 16.283231],
    [-16.145435, 16.282931],
  ],
  [
    [-16.145413, 16.28289],
    [-16.144745, 16.2832],
    [-16.144551, 16.282724],
    [-16.145273, 16.282424],
  ],
  [
    [-16.145996, 16.282828],
    [-16.1455, 16.283024],
    [-16.145306, 16.282404],
    [-16.14578, 16.282228],
  ],
];
/** Casier d'Aminata : le plus grand, au centre du bloc. */
const FEATURED_INDEX = 9;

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
  "Astou Diagne",
  "Moustapha Wade",
  "Dieynaba Sène",
  "Amadou Seck",
];
const CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const STAGES = ["Repiquage", "Entretien", "Montaison", "Épiaison"];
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

/** Aminata porte le casier C5 dans les films : la parcelle de la position C5 prend le sien, B4. */
function casierOf(row: number, col: number, featured: boolean) {
  if (featured) return "C5";
  if (row === 2 && col === 4) return "B4";
  return `${"ABCDE"[row] ?? "A"}${col + 1}`;
}

const closed = (field: [number, number][]): [number, number][] => [...field, field[0] ?? [0, 0]];

export const PARCELS: DemoParcel[] = (() => {
  const out: DemoParcel[] = [];
  let k = 0;
  FIELDS.forEach((field, n) => {
    const row = Math.floor(n / COLS);
    const col = n % COLS;
    const featured = n === FEATURED_INDEX;
    // Surface fictive : elle ne vient pas du contour.
    const w = 92 + ((row * 7 + col * 13) % 22);
    const h = 100 + ((row * 11 + col * 5) % 18);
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
      casier: casierOf(row, col, featured),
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
      ring: closed(field),
    });
    if (!featured) k++;
  });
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
