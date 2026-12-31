/**
 * Végétation des parcelles vue par satellite (Sentinel-2, `GET /satellite/parcels/`) et
 * couleurs des couches de la carte de l'agent : statut, culture, NDVI / NDMI / NDWI.
 * Les classes NDVI sont les mêmes que sur la carte du Web OS ; les couleurs des cultures sont
 * choisies pour rester distinctes du vert des statuts et lisibles sur l'image satellite.
 */
import { useEffect, useState } from "react";

import { api } from "./client";
import type { components } from "./schema";
import { cachedGet } from "./offline-cache";

export type Vegetation = components["schemas"]["OrganizationVegetation"];
export type VegetationRow = components["schemas"]["WatchItem"];
export type VegetationIndex = "ndvi" | "ndmi" | "ndwi";
export type MapLayer = "status" | "crop" | "vegetation";

export const INDEX_LABELS: Record<VegetationIndex, { short: string; name: string; help: string }> = {
  ndvi: { short: "NDVI", name: "Vigueur", help: "Vigueur de la végétation : de 0 (sol nu) à environ 0,9 (culture dense)." },
  ndmi: { short: "NDMI", name: "Humidité", help: "Eau dans les feuilles : une baisse nette peut signaler un manque d'eau." },
  ndwi: { short: "NDWI", name: "Eau", help: "Eau libre en surface : utile pour suivre la lame d'eau du riz irrigué." },
};

export type IndexClass = { key: string; label: string; min: number; color: string };

/**
 * Classes de chaque indice. NDVI : mêmes seuils que le Web OS. NDMI et NDWI : seuils indicatifs,
 * à faire valider par l'équipe agronomie.
 */
export const INDEX_CLASSES: Record<VegetationIndex, IndexClass[]> = {
  ndvi: [
    { key: "v1", label: "Très faible", min: -1, color: "#C0392B" },
    { key: "v2", label: "Faible", min: 0.2, color: "#E8875A" },
    { key: "v3", label: "Moyenne", min: 0.35, color: "#E9CF7A" },
    { key: "v4", label: "Bonne", min: 0.5, color: "#8CC26A" },
    { key: "v5", label: "Dense", min: 0.65, color: "#1F8A4C" },
  ],
  ndmi: [
    { key: "m1", label: "Très sec", min: -1, color: "#A0522D" },
    { key: "m2", label: "Sec", min: -0.1, color: "#D9A066" },
    { key: "m3", label: "Moyen", min: 0.1, color: "#E9E2B0" },
    { key: "m4", label: "Humide", min: 0.25, color: "#7FB8D9" },
    { key: "m5", label: "Très humide", min: 0.4, color: "#2F6EA8" },
  ],
  ndwi: [
    { key: "w1", label: "Sec", min: -1, color: "#C9B28A" },
    { key: "w2", label: "Peu d'eau", min: -0.3, color: "#E6DDBF" },
    { key: "w3", label: "Humide", min: 0, color: "#8EC3E6" },
    { key: "w4", label: "Eau libre", min: 0.2, color: "#1F6FB2" },
  ],
};
export const NO_IMAGE_COLOR = "#7A9286";
export const UNTRACKED_COLOR = "#C5D2C6";

export function indexValue(row: VegetationRow | undefined, index: VegetationIndex): number | null {
  if (!row) return null;
  return index === "ndvi" ? row.ndvi_mean : index === "ndmi" ? row.ndmi_mean : row.ndwi_mean;
}

export function classOf(index: VegetationIndex, v: number | null): IndexClass | null {
  if (v === null || Number.isNaN(v)) return null;
  let found: IndexClass | null = null;
  for (const c of INDEX_CLASSES[index]) if (v >= c.min) found = c;
  return found;
}

/** Couleur d'une parcelle sur la couche végétation : sa classe, « sans image » ou « non suivie ». */
export function vegetationColor(row: VegetationRow | undefined, index: VegetationIndex): string {
  if (!row) return UNTRACKED_COLOR;
  return classOf(index, indexValue(row, index))?.color ?? NO_IMAGE_COLOR;
}

export function formatIndex(v: number | null | undefined): string {
  return v === null || v === undefined ? "—" : v.toFixed(2).replace(".", ",");
}

/** Couleur fixe par culture : la couleur suit la culture, jamais son rang. */
const CROP_COLORS: Record<string, string> = {
  riz: "#26A69A",
  oignon: "#9B59B6",
  tomate: "#E74C3C",
  maïs: "#E8AA17",
  mais: "#E8AA17",
  piment: "#B9830A",
  arachide: "#C68642",
  "pomme de terre": "#8D6E63",
  gombo: "#16A085",
};
const SPARE_COLORS = ["#2980B9", "#D35400", "#7F8C8D", "#27AE60", "#8E44AD"];
export const NO_CROP_COLOR = "#9AA7A0";
export const NO_CROP = "Sans culture en cours";

function cropKey(name: string): string {
  return name.trim().toLowerCase();
}

/** Une couleur par culture : la sienne si connue, sinon une couleur de réserve (ordre alphabétique). */
export function cropPalette(crops: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  let spare = 0;
  for (const crop of [...new Set(crops)].sort((a, b) => a.localeCompare(b, "fr"))) {
    const k = cropKey(crop);
    out[crop] = CROP_COLORS[k] ?? CROP_COLORS[k.split(/[\s(]/)[0] ?? k] ?? SPARE_COLORS[spare++ % SPARE_COLORS.length] ?? NO_CROP_COLOR;
  }
  return out;
}

/** Couleur de chaque parcelle pour la couche choisie (`undefined` : couleur du statut). */
export function layerTints(
  layer: MapLayer,
  parcelIds: string[],
  byParcel: Record<string, VegetationRow>,
  index: VegetationIndex,
  palette: Record<string, string>,
): Record<string, string> | undefined {
  if (layer === "status") return undefined;
  const out: Record<string, string> = {};
  for (const id of parcelIds) {
    const row = byParcel[id];
    out[id] = layer === "vegetation" ? vegetationColor(row, index) : row?.crop ? (palette[row.crop] ?? NO_CROP_COLOR) : NO_CROP_COLOR;
  }
  return out;
}

export type VegetationState = {
  data: Vegetation | null;
  byParcel: Record<string, VegetationRow>;
  offline: boolean;
  loading: boolean;
};

/** Végétation de l'organisation (copie gardée pour le hors ligne). */
export function useVegetation(workspace: string | null | undefined): VegetationState {
  const [state, setState] = useState<VegetationState>({ data: null, byParcel: {}, offline: false, loading: true });
  useEffect(() => {
    if (!workspace || workspace === "personal") {
      setState({ data: null, byParcel: {}, offline: false, loading: false });
      return;
    }
    let alive = true;
    void cachedGet<Vegetation>(api, "/api/v1/satellite/parcels/", { workspace })
      .then((r) => {
        if (!alive) return;
        const byParcel = Object.fromEntries(r.data.parcels.map((p) => [p.id, p]));
        setState({ data: r.data, byParcel, offline: r.offline, loading: false });
      })
      .catch(() => alive && setState((s) => ({ ...s, loading: false })));
    return () => {
      alive = false;
    };
  }, [workspace]);
  return state;
}
