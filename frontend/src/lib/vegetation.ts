/** Lot 44B : indices satellite, libellés et classes de la couche « Végétation » de la carte. */

export type VegetationIndex = "ndvi" | "ndmi" | "ndwi";

export const INDEX_LABELS: Record<
  VegetationIndex,
  { short: string; name: string; help: string }
> = {
  ndvi: {
    short: "NDVI",
    name: "Vigueur de la végétation",
    help: "NDVI : vigueur de la végétation, de 0 (sol nu) à environ 0,9 (culture dense).",
  },
  ndmi: {
    short: "NDMI",
    name: "Humidité de la végétation",
    help: "NDMI : eau contenue dans les feuilles ; une baisse nette peut signaler un manque d'eau.",
  },
  ndwi: {
    short: "NDWI",
    name: "Eau en surface",
    help: "NDWI : eau libre en surface, utile pour suivre la lame d'eau du riz irrigué.",
  },
};

export function indexValue(
  p: {
    ndvi_mean: number | null;
    ndmi_mean: number | null;
    ndwi_mean: number | null;
  },
  index: VegetationIndex,
): number | null {
  return index === "ndvi"
    ? p.ndvi_mean
    : index === "ndmi"
      ? p.ndmi_mean
      : p.ndwi_mean;
}

export function formatIndex(v: number | null | undefined): string {
  return v === null || v === undefined
    ? "—"
    : v.toLocaleString("fr-FR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
}

export function shortDate(iso: string, withYear = false): string {
  return new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
  });
}

/** Classes du NDVI sur la carte (échelle de vigueur, sans jugement par rapport à la normale). */
export const NDVI_CLASSES: {
  key: string;
  label: string;
  min: number;
  color: string;
}[] = [
  { key: "v1", label: "Très faible", min: -1, color: "#c0392b" },
  { key: "v2", label: "Faible", min: 0.2, color: "#e8875a" },
  { key: "v3", label: "Moyenne", min: 0.35, color: "#e9cf7a" },
  { key: "v4", label: "Bonne", min: 0.5, color: "#8cc26a" },
  { key: "v5", label: "Dense", min: 0.65, color: "#1f8a4c" },
];
export const NO_IMAGE_COLOR = "#7a9286";
export const UNTRACKED_COLOR = "#c5d2c6";

export function ndviClass(v: number | null): string {
  if (v === null) return "none";
  let key = "v1";
  for (const c of NDVI_CLASSES) if (v >= c.min) key = c.key;
  return key;
}

export type VegetationInfo = {
  /** Classe de vigueur (`v1`…`v5`), `none` sans image fiable. */
  vclass: string;
  ndvi: number | null;
  observedOn: string | null;
  changePct: number | null;
  state: "drop" | "stable" | "no_image";
  validPct: number | null;
};

export function vegetationByParcel(
  rows: {
    id: string;
    state: "drop" | "stable" | "no_image";
    observed_on: string | null;
    ndvi_mean: number | null;
    change_pct: number | null;
    valid_pixel_pct: number | null;
  }[],
): Record<string, VegetationInfo> {
  return Object.fromEntries(
    rows.map((r) => [
      r.id,
      {
        vclass: r.state === "no_image" ? "none" : ndviClass(r.ndvi_mean),
        ndvi: r.state === "no_image" ? null : r.ndvi_mean,
        observedOn: r.observed_on,
        changePct: r.state === "no_image" ? null : r.change_pct,
        state: r.state,
        validPct: r.valid_pixel_pct,
      },
    ]),
  );
}
