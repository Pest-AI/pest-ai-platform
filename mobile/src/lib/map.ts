/**
 * Carte des parcelles (lot 19B) : fonds de carte, couleurs des repères et itinéraire.
 * Mêmes fonds que le Web OS (plan Carto Voyager, satellite Esri World Imagery).
 */
import type { CachedParcel } from "./parcel-cache";
import type { Position } from "./geo";

export type BaseLayer = "plan" | "satellite";

export const BASE_LAYERS: Record<BaseLayer, { url: string; attribution: string; maxZoom: number }> = {
  plan: {
    url: "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
    attribution: "© OpenStreetMap, © CARTO",
    maxZoom: 20,
  },
  satellite: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Imagerie © Esri",
    maxZoom: 19,
  },
};

export type ParcelMapProps = {
  parcels: CachedParcel[];
  selectedId?: string | null;
  onSelect?: (p: CachedParcel | null) => void;
  /** Position de l'agent [longitude, latitude]. */
  position?: Position | null;
  /** Précision de la position, en mètres. */
  accuracy?: number | null;
  base?: BaseLayer;
  height?: number;
  /** Repère numéroté (tournée du jour) : texte court et couleur, par identifiant de parcelle. */
  labels?: Record<string, { text: string; color: string }>;
  /** Change quand la sélection de parcelles change (filtre, recherche) : la carte se recadre. */
  fitKey?: string;
  /** Rien d'autre que les contours (mini-carte d'une fiche) : pas de repère, pas de zoom. */
  still?: boolean;
  /** Couleur de chaque parcelle (couche culture ou végétation), à la place de celle du statut. */
  tints?: Record<string, string>;
  /** Carte figée : marge sous le crédit des tuiles (40 par défaut, sous la feuille d'une fiche). */
  creditOffset?: number;
};

/** Filtres de la carte : par statut de la parcelle. */
export const MAP_FILTERS = [
  { key: "all", label: "Toutes", statuses: null },
  { key: "active", label: "Actives", statuses: ["active"] },
  { key: "check", label: "À vérifier", statuses: ["pending_validation"] },
  { key: "draft", label: "Brouillons", statuses: ["draft"] },
] as const;

export type MapFilter = (typeof MAP_FILTERS)[number]["key"];

export function filterParcels(parcels: CachedParcel[], filter: MapFilter): CachedParcel[] {
  const f = MAP_FILTERS.find((x) => x.key === filter);
  if (!f?.statuses) return parcels;
  return parcels.filter((p) => (f.statuses as readonly string[]).includes(p.status));
}

export function countByFilter(parcels: CachedParcel[]): Record<MapFilter, number> {
  const out = {} as Record<MapFilter, number>;
  for (const f of MAP_FILTERS) out[f.key] = filterParcels(parcels, f.key).length;
  return out;
}

/** Lien d'itinéraire vers la parcelle (Google Maps, ouvert par le téléphone). */
/** Couches de la tournée du jour (app agent V2), avant les filtres par statut. */
export const TOUR_FILTERS = [
  { key: "tour", label: "À visiter" },
  { key: "alerts", label: "Alertes" },
  { key: "done", label: "Faites" },
] as const;
export type TourFilter = (typeof TOUR_FILTERS)[number]["key"];

export function directionsUrl(centroid: Position): string {
  const [lon, lat] = centroid;
  return `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(6)},${lon.toFixed(6)}&travelmode=walking`;
}
