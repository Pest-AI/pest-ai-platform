import { useEffect, useRef, useState } from "react";
import type { Map as MapLibreMap, MapMouseEvent } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { CENTER, PARCELS, byId, centroid, colorOf, type Layer } from "./geo";

/**
 * Carte de la maquette, comme celle du Web OS : imagerie Esri (ou plan CARTO), contours colorés
 * selon la couche choisie, parcelle sélectionnée cernée de blanc. Chargée seulement dans le
 * navigateur. Licences : un site public commercial demande un compte ArcGIS (jeton dans
 * VITE_ESRI_TOKEN, ajouté aux adresses des tuiles) ; le plan CARTO a ses propres conditions.
 */

const TOKEN = (import.meta.env["VITE_ESRI_TOKEN"] as string | undefined) ?? "";
const SATELLITE =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" +
  (TOKEN ? `?token=${encodeURIComponent(TOKEN)}` : "");
const PLAN = "https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png";

export type Base = "satellite" | "plan";

const DATA = {
  type: "FeatureCollection" as const,
  features: PARCELS.map((p) => ({
    type: "Feature" as const,
    id: p.id,
    properties: {
      id: p.id,
      avancement: colorOf(p, "avancement"),
      cultures: colorOf(p, "cultures"),
      statut: colorOf(p, "statut"),
    },
    geometry: { type: "Polygon" as const, coordinates: [p.ring] },
  })),
};

export function SatMap({
  layer = "avancement",
  base = "satellite",
  selected,
  onSelect,
  focus = false,
  only = false,
  zoom = 15.7,
  className = "",
}: {
  layer?: Layer;
  base?: Base;
  selected: string | null;
  onSelect?: (id: string) => void;
  /** Centrer et rapprocher la carte sur la parcelle choisie. */
  focus?: boolean;
  /** N'afficher que la parcelle choisie (fiche, téléphone). */
  only?: boolean;
  zoom?: number;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const [ready, setReady] = useState(false);
  const select = useRef(onSelect);
  select.current = onSelect;
  const start = byId(selected);
  const near = focus || only;
  const startCenter = near && start ? centroid(start.ring) : CENTER;

  useEffect(() => {
    let alive = true;
    void import("maplibre-gl").then(({ default: maplibre }) => {
      if (!alive || !box.current) return;
      const m = new maplibre.Map({
        container: box.current,
        attributionControl: false,
        // Carte figée (pas de zoom à la molette dans la page) mais cliquable.
        scrollZoom: false,
        boxZoom: false,
        dragRotate: false,
        dragPan: false,
        keyboard: false,
        doubleClickZoom: false,
        touchZoomRotate: false,
        touchPitch: false,
        center: startCenter,
        zoom: only ? zoom + 0.7 : near ? zoom + 1.4 : zoom,
        style: {
          version: 8,
          sources: {
            sat: { type: "raster", tiles: [SATELLITE], tileSize: 256, maxzoom: 19 },
            plan: { type: "raster", tiles: [PLAN], tileSize: 256, maxzoom: 19 },
            parcels: { type: "geojson", data: DATA, promoteId: "id" },
          },
          layers: [
            { id: "fond", type: "background", paint: { "background-color": "#16301f" } },
            { id: "sat", type: "raster", source: "sat" },
            { id: "plan", type: "raster", source: "plan", layout: { visibility: "none" } },
            {
              id: "surface",
              type: "fill",
              source: "parcels",
              paint: { "fill-color": ["get", layer], "fill-opacity": 0.35 },
            },
            {
              id: "contour",
              type: "line",
              source: "parcels",
              paint: { "line-color": ["get", layer], "line-width": 2 },
            },
            {
              id: "choisie",
              type: "line",
              source: "parcels",
              filter: ["==", ["get", "id"], "__aucune__"],
              paint: { "line-color": "#ffffff", "line-width": 3.5 },
            },
          ],
        },
      });
      m.on("load", () => {
        if (alive) setReady(true);
      });
      m.on(
        "click",
        "surface",
        (e: MapMouseEvent & { features?: { properties: { id?: string } }[] }) => {
          const id = e.features?.[0]?.properties.id;
          if (id) select.current?.(id);
        },
      );
      m.on("mousemove", "surface", () => {
        if (select.current) m.getCanvas().style.cursor = "pointer";
      });
      m.on("mouseleave", "surface", () => {
        m.getCanvas().style.cursor = "";
      });
      map.current = m;
    });
    return () => {
      alive = false;
      map.current?.remove();
      map.current = null;
    };
    // La carte est créée une fois ; les changements passent par l'effet suivant.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    m.setLayoutProperty("sat", "visibility", base === "satellite" ? "visible" : "none");
    m.setLayoutProperty("plan", "visibility", base === "plan" ? "visible" : "none");
    m.setPaintProperty("surface", "fill-color", ["get", layer]);
    m.setPaintProperty("contour", "line-color", ["get", layer]);
    const filter = only && selected ? ["==", ["get", "id"], selected] : null;
    m.setFilter("surface", filter as never);
    m.setFilter("contour", filter as never);
    m.setFilter("choisie", ["==", ["get", "id"], selected ?? "__aucune__"]);
    const p = byId(selected);
    const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 900;
    if (near && p)
      m.easeTo({ center: centroid(p.ring), zoom: only ? zoom + 0.7 : zoom + 1.4, duration });
    else m.easeTo({ center: CENTER, zoom, duration });
  }, [ready, selected, layer, base, near, only, zoom]);

  return (
    <div
      className={`overflow-hidden bg-os-map ${/\babsolute\b/.test(className) ? "" : "relative"} ${className}`}
    >
      {/* maplibre impose position: relative à son conteneur : on le place dans un calque absolu. */}
      <div className="absolute inset-0">
        <div ref={box} className="h-full w-full" />
      </div>
      <span className="pointer-events-none absolute right-1.5 bottom-1 rounded bg-white/80 px-1 text-[9px] text-os-ink">
        {base === "satellite" ? "Imagerie © Esri, Maxar" : "© OpenStreetMap, © CARTO"}
      </span>
    </div>
  );
}
