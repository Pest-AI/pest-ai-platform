import { useEffect, useRef, useState } from "react";
import type { GeoJSONSource, Map as MapLibreMap, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { CENTER, CROP_COLOR, FEATURED, PARCELS, centroid, type Crop } from "@/components/tour/geo";
import { cropIconHtml } from "./CropIcon";

/**
 * Carte satellite du film de l'accueil : vraie imagerie Esri, vrais casiers, données fictives. Elle sait
 * dessiner le contour d'une parcelle pendant que l'agent marche (`trace`), filtrer par
 * spéculation (`crops`), et colorer la végétation vue par satellite (`mode="vegetation"`).
 * Pilotée uniquement par ses propriétés : rien à cliquer.
 */

const TOKEN = (import.meta.env["VITE_ESRI_TOKEN"] as string | undefined) ?? "";
const SATELLITE =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" +
  (TOKEN ? `?token=${encodeURIComponent(TOKEN)}` : "");
/**
 * Niveau le plus fin disponible à Ross Béthio : au-delà, Esri renvoie une tuile grise « Map data
 * not yet available ». MapLibre agrandit donc le niveau 17 sur les plans rapprochés.
 */
const SATELLITE_MAXZOOM = 17;

export type FilmMapMode = "cultures" | "vegetation" | "ndmi" | "risque" | "objectif" | "recolte";

/** Couches calculées (films Agro-industriels et Financeurs) : une valeur par parcelle, sans passage. */
const STATIC_MODES = ["risque", "objectif", "recolte"] as const;
/** Risque : faible, moyen, élevé. */
export const RISK = ["#3a9442", "#e8aa17", "#d64545"] as const;
/** Écart à l'objectif : au-dessus, dans l'objectif, en dessous. */
export const TARGET = ["#1b7a2f", "#8cc43f", "#e8771a"] as const;
/** Semaine de récolte estimée : de la plus proche à la plus lointaine. */
export const HARVEST = ["#f6d365", "#e8aa17", "#b9830a", "#6b4a06"] as const;

/**
 * Indices satellite fictifs, en cinq classes, pour six passages Sentinel-2 (du plus ancien au
 * plus récent) : la parcelle d'Aminata décroche passage après passage, quelques autres aussi.
 * NDVI : vigueur de la végétation (vert dense à orange). NDMI : humidité de la végétation,
 * donc stress hydrique (bleu humide à rouge sec).
 */
export const NDVI = ["#1b7a2f", "#3a9442", "#8cc43f", "#e8c517", "#e8771a"] as const;
export const NDMI = ["#1e5fbf", "#5b9be6", "#c9d6cf", "#f0a03c", "#d64545"] as const;
export const PASSES = 6;

/** Classe de 0 (meilleure) à 4 (plus faible) d'une parcelle à un passage. */
function grade(id: string, n: number, pass: number): number {
  if (id === FEATURED.id) return [1, 1, 1, 2, 3, 4][pass] ?? 3;
  const base = n % 11 === 4 ? 3 : n % 7 === 5 ? 2 : n % 3 === 0 ? 1 : n % 2 ? 0 : 1;
  const drift = n % 11 === 4 && pass >= 4 ? 1 : (n + pass) % 9 === 0 ? 1 : 0;
  return Math.min(4, base + drift);
}

/** Classe d'une parcelle (rang `n`) sur la couche satellite affichée. */
const gradeOn = (ndmi: boolean, id: string, n: number, pass: number) =>
  grade(id, ndmi ? (n * 5) % 23 : n, pass);

/** Nombre de parcelles par classe (0 à 4) à un passage : l'histogramme dit ce que montre la carte. */
export function gradeCounts(ndmi: boolean, pass: number): number[] {
  const counts = [0, 0, 0, 0, 0];
  PARCELS.forEach((p, n) => counts[gradeOn(ndmi, p.id, n, pass)]!++);
  return counts;
}

/** Observations de terrain fictives (centres de quelques parcelles). */
const PINS = PARCELS.filter((p, n) => p.featured || n % 6 === 1).map((p, n) => ({
  type: "Feature" as const,
  properties: { strong: p.featured || n % 2 === 0 },
  geometry: { type: "Point" as const, coordinates: centroid(p.ring) },
}));

const ALL = {
  type: "FeatureCollection" as const,
  features: PARCELS.map((p, n) => ({
    type: "Feature" as const,
    id: p.id,
    properties: {
      id: p.id,
      crop: p.crop,
      cultures: CROP_COLOR[p.crop],
      risque: RISK[Math.min(2, Math.max(0, grade(p.id, n, PASSES - 1) - 1))],
      objectif: TARGET[Math.min(2, Math.floor(grade(p.id, n, PASSES - 1) / 1.5))],
      recolte: HARVEST[(n * 7 + 3) % 4],
      ...Object.fromEntries(
        Array.from({ length: PASSES }, (_, k) => [
          [`vegetation_${k}`, NDVI[gradeOn(false, p.id, n, k)]],
          [`ndmi_${k}`, NDMI[gradeOn(true, p.id, n, k)]],
        ]).flat(),
      ),
    },
    geometry: { type: "Polygon" as const, coordinates: [p.ring] },
  })),
};

/** Portion du contour parcourue par l'agent (0 à 1), en suivant les côtés. */
function partial(ring: [number, number][], t: number): [number, number][] {
  const seg = ring.slice(1).map((p, i) => Math.hypot(p[0] - ring[i]![0], p[1] - ring[i]![1]));
  const total = seg.reduce((a, b) => a + b, 0);
  let left = Math.max(0, Math.min(1, t)) * total;
  const out: [number, number][] = [ring[0]!];
  for (let i = 0; i < seg.length; i++) {
    const a = ring[i]!;
    const b = ring[i + 1]!;
    const len = seg[i]!;
    if (left >= len) {
      out.push(b);
      left -= len;
    } else {
      const k = len ? left / len : 0;
      out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
      break;
    }
  }
  return out;
}

const line = (coords: [number, number][]) => ({
  type: "FeatureCollection" as const,
  features:
    coords.length > 1
      ? [
          {
            type: "Feature" as const,
            properties: {},
            geometry: { type: "LineString" as const, coordinates: coords },
          },
        ]
      : [],
});

const point = (c: [number, number] | undefined) => ({
  type: "FeatureCollection" as const,
  features: c
    ? [
        {
          type: "Feature" as const,
          properties: {},
          geometry: { type: "Point" as const, coordinates: c },
        },
      ]
    : [],
});

export function FilmMap({
  crops = null,
  selected = null,
  trace = null,
  mode = "cultures",
  near = false,
  pins = false,
  closeZoom = 16.9,
  pass = PASSES - 1,
  icons = true,
  className = "",
}: {
  /** Spéculations affichées (toutes si `null`). */
  crops?: Crop[] | null;
  selected?: string | null;
  /** Avancement du tracé de la parcelle d'Aminata (0 à 1), ou `null` hors tracé. */
  trace?: number | null;
  mode?: FilmMapMode;
  /** Rapprocher la carte de la parcelle d'Aminata. */
  near?: boolean;
  /** Afficher les observations de terrain. */
  pins?: boolean;
  /** Zoom quand la carte est rapprochée de la parcelle. */
  closeZoom?: number;
  /** Passage satellite affiché (0 le plus ancien). */
  pass?: number;
  /** Icône de la culture au centre de chaque parcelle. */
  icons?: boolean;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const markers = useRef<{ id: string; crop: Crop; marker: Marker }[]>([]);
  const map = useRef<MapLibreMap | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    void import("maplibre-gl").then(({ default: maplibre }) => {
      if (!alive || !box.current) return;
      const m = new maplibre.Map({
        container: box.current,
        attributionControl: false,
        interactive: false,
        center: near ? centroid(FEATURED.ring) : CENTER,
        zoom: near ? closeZoom : 15.7,
        style: {
          version: 8,
          sources: {
            sat: { type: "raster", tiles: [SATELLITE], tileSize: 256, maxzoom: SATELLITE_MAXZOOM },
            parcels: { type: "geojson", data: ALL, promoteId: "id" },
            trace: { type: "geojson", data: line([]) },
            agent: { type: "geojson", data: point(undefined) },
            pins: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
          },
          layers: [
            { id: "fond", type: "background", paint: { "background-color": "#1d3324" } },
            { id: "sat", type: "raster", source: "sat" },
            {
              id: "surface",
              type: "fill",
              source: "parcels",
              paint: { "fill-color": ["get", "cultures"], "fill-opacity": 0.38 },
            },
            {
              id: "contour",
              type: "line",
              source: "parcels",
              paint: { "line-color": ["get", "cultures"], "line-width": 2 },
            },
            {
              id: "choisie",
              type: "line",
              source: "parcels",
              filter: ["==", ["get", "id"], "__aucune__"],
              paint: { "line-color": "#ffffff", "line-width": 4 },
            },
            {
              id: "trace",
              type: "line",
              source: "trace",
              layout: { "line-cap": "round", "line-join": "round" },
              paint: { "line-color": "#e8aa17", "line-width": 4.5 },
            },
            {
              id: "pins",
              type: "circle",
              source: "pins",
              paint: {
                "circle-radius": 9,
                "circle-color": ["case", ["get", "strong"], "#dc2626", "#e8aa17"],
                "circle-stroke-color": "#ffffff",
                "circle-stroke-width": 3,
              },
            },
            {
              id: "agent-halo",
              type: "circle",
              source: "agent",
              paint: { "circle-radius": 16, "circle-color": "#2f7ed8", "circle-opacity": 0.25 },
            },
            {
              id: "agent",
              type: "circle",
              source: "agent",
              paint: {
                "circle-radius": 7,
                "circle-color": "#2f7ed8",
                "circle-stroke-color": "#ffffff",
                "circle-stroke-width": 3,
              },
            },
          ],
        },
      });
      markers.current = PARCELS.map((p) => {
        const el = document.createElement("div");
        el.innerHTML = cropIconHtml(p.crop, 20);
        el.style.pointerEvents = "none";
        const marker = new maplibre.Marker({ element: el }).setLngLat(centroid(p.ring)).addTo(m);
        return { id: p.id, crop: p.crop, marker };
      });
      // Point invisible au centre de la parcelle d'Aminata : la souris du film vise la parcelle
      // qui s'entoure, où qu'elle tombe à l'écran.
      const anchor = document.createElement("div");
      anchor.setAttribute("data-demo", "parcelle-choisie");
      anchor.style.cssText = "width:2px;height:2px;pointer-events:none";
      new maplibre.Marker({ element: anchor }).setLngLat(centroid(FEATURED.ring)).addTo(m);
      // Le style est intégré : il est prêt avant les tuiles. Attendre « load » laisserait la carte
      // sans ses couleurs tant qu'une tuile manque.
      const mark = () => alive && setReady(true);
      m.on("style.load", mark);
      m.on("load", mark);
      if (m.isStyleLoaded()) mark();
      map.current = m;
    });
    return () => {
      alive = false;
      map.current?.remove();
      map.current = null;
    };
    // Créée une fois ; la suite passe par l'effet suivant.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    const fixed = mode === "cultures" || (STATIC_MODES as readonly string[]).includes(mode);
    const color = ["get", fixed ? mode : `${mode}_${pass}`];
    m.setPaintProperty("surface", "fill-color", color);
    m.setPaintProperty("contour", "line-color", color);
    m.setPaintProperty("surface", "fill-opacity", mode === "cultures" ? 0.38 : 0.62);

    const tracing = trace !== null;
    const parts: unknown[] = ["all"];
    if (crops) parts.push(["in", ["get", "crop"], ["literal", crops]]);
    // Pendant le tracé, la parcelle d'Aminata n'existe pas encore : seul le trait se dessine.
    if (tracing && trace < 1) parts.push(["!=", ["get", "id"], FEATURED.id]);
    const filter = parts.length > 1 ? parts : null;
    m.setFilter("surface", filter as never);
    m.setFilter("contour", filter as never);
    m.setFilter("choisie", ["==", ["get", "id"], selected ?? "__aucune__"]);

    const done = tracing ? partial(FEATURED.ring, trace) : [];
    (m.getSource("trace") as GeoJSONSource | undefined)?.setData(
      line(tracing && trace < 1 ? done : []),
    );
    (m.getSource("agent") as GeoJSONSource | undefined)?.setData(
      point(tracing && trace < 1 ? done[done.length - 1] : undefined),
    );
    (m.getSource("pins") as GeoJSONSource | undefined)?.setData({
      type: "FeatureCollection",
      features: pins ? PINS : [],
    });
    for (const { id, crop, marker } of markers.current) {
      const shown =
        icons &&
        mode === "cultures" &&
        (!crops || crops.includes(crop)) &&
        !(tracing && trace < 1 && id === FEATURED.id);
      marker.getElement().style.display = shown ? "block" : "none";
    }
  }, [ready, crops, selected, trace, mode, pins, pass, icons]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    // Changement de cadrage instantané : le film change d'écran au même moment.
    m.jumpTo({ center: near ? centroid(FEATURED.ring) : CENTER, zoom: near ? closeZoom : 15.7 });
    m.triggerRepaint();
  }, [ready, near, closeZoom]);

  return (
    <div className={`overflow-hidden bg-[#1d3324] ${className}`}>
      <div className="absolute inset-0">
        <div ref={box} className="h-full w-full" />
      </div>
      <span className="pointer-events-none absolute right-1.5 bottom-1 rounded bg-white/80 px-1 text-[9px] text-os-ink">
        Imagerie © Esri, Maxar
      </span>
    </div>
  );
}
