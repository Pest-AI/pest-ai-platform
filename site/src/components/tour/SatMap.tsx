import { useEffect, useRef, useState } from "react";
import type { Map as MapLibreMap, MapMouseEvent } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { CENTER, CROP_COLOR, FEATURED, PARCELS, centroid } from "./geo";

/**
 * Carte satellite de la visite guidée, comme celle du Web OS : imagerie Esri, contours colorés
 * par culture, parcelle choisie cernée de blanc. Chargée seulement dans le navigateur.
 * Licence : un site public commercial demande un compte ArcGIS ; mettre son jeton dans
 * VITE_ESRI_TOKEN (il est ajouté aux adresses des tuiles).
 */

const TOKEN = (import.meta.env["VITE_ESRI_TOKEN"] as string | undefined) ?? "";
const SATELLITE =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" +
  (TOKEN ? `?token=${encodeURIComponent(TOKEN)}` : "");

type View = "zone" | "parcel" | "contour";

const FEATURES = {
  type: "FeatureCollection" as const,
  features: PARCELS.map((p) => ({
    type: "Feature" as const,
    id: p.id,
    properties: { id: p.id, color: CROP_COLOR[p.crop], featured: p.featured ? 1 : 0 },
    geometry: { type: "Polygon" as const, coordinates: [p.ring] },
  })),
};

const FEATURED_CENTER = centroid(FEATURED?.ring ?? [[...CENTER], [...CENTER]]);

const CAMERA: Record<View, { center: [number, number]; zoom: number }> = {
  zone: { center: CENTER, zoom: 15.6 },
  parcel: { center: FEATURED_CENTER, zoom: 16.9 },
  contour: { center: FEATURED_CENTER, zoom: 16.4 },
};

export function SatMap({
  view,
  selected,
  highlight = false,
  onSelect,
  className = "",
}: {
  view: View;
  selected: string | null;
  /** Cercle d'or autour de la parcelle suivie, pour inviter à cliquer. */
  highlight?: boolean;
  onSelect?: (id: string) => void;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const [ready, setReady] = useState(false);
  const select = useRef(onSelect);
  select.current = onSelect;

  useEffect(() => {
    let alive = true;
    void import("maplibre-gl").then(({ default: maplibre }) => {
      if (!alive || !box.current) return;
      const onlyFeatured = view === "contour";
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
        center: CAMERA[view].center,
        zoom: CAMERA[view].zoom,
        style: {
          version: 8,
          sources: {
            sat: {
              type: "raster",
              tiles: [SATELLITE],
              tileSize: 256,
              maxzoom: 19,
              attribution: "Imagerie © Esri, Maxar, Earthstar Geographics",
            },
            parcels: { type: "geojson", data: FEATURES, promoteId: "id" },
          },
          layers: [
            { id: "fond", type: "background", paint: { "background-color": "#16301f" } },
            { id: "sat", type: "raster", source: "sat" },
            {
              id: "surface",
              type: "fill",
              source: "parcels",
              ...(onlyFeatured ? { filter: ["==", ["get", "featured"], 1] } : {}),
              paint: {
                "fill-color": ["get", "color"],
                "fill-opacity": [
                  "case",
                  ["boolean", ["feature-state", "selected"], false],
                  0.18,
                  0.38,
                ],
              },
            },
            {
              id: "contour",
              type: "line",
              source: "parcels",
              ...(onlyFeatured ? { filter: ["==", ["get", "featured"], 1] } : {}),
              paint: { "line-color": ["get", "color"], "line-width": 2 },
            },
            {
              id: "vedette",
              type: "line",
              source: "parcels",
              filter: ["==", ["get", "featured"], 1],
              layout: { visibility: "none" },
              paint: { "line-color": "#e8aa17", "line-width": 4 },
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
        if (!alive) return;
        setReady(true);
      });
      m.on(
        "click",
        "surface",
        (e: MapMouseEvent & { features?: { properties: { id?: string } }[] }) => {
          const id = e.features?.[0]?.properties.id;
          if (id) select.current?.(id);
        },
      );
      m.on("mouseenter", "surface", () => {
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
    // La carte est créée une fois ; les changements de vue passent par l'effet suivant.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    m.setLayoutProperty("vedette", "visibility", highlight ? "visible" : "none");
    m.setFilter("choisie", ["==", ["get", "id"], selected ?? "__aucune__"]);
    PARCELS.forEach((p) =>
      m.setFeatureState({ source: "parcels", id: p.id }, { selected: p.id === selected }),
    );
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    m.easeTo({ ...CAMERA[view], duration: reduce ? 0 : 1400 });
  }, [ready, selected, view, highlight]);

  return (
    <div
      className={`overflow-hidden bg-os-map ${/\babsolute\b/.test(className) ? "" : "relative"} ${className}`}
    >
      {/* maplibre impose position: relative à son conteneur : on le place dans un calque absolu. */}
      <div className="absolute inset-0">
        <div ref={box} className="h-full w-full" />
      </div>
      <span className="pointer-events-none absolute right-1.5 bottom-1 text-[9px] text-white/70">
        Imagerie © Esri, Maxar
      </span>
    </div>
  );
}
