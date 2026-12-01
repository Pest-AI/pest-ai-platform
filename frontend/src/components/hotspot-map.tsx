"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import type { Map as MapLibreMap } from "maplibre-gl";
import { useEffect, useRef } from "react";

export type Hotspot = {
  kind: "confirmed" | "signal";
  label: string;
  crop: string | null;
  zone: string | null;
  count: number;
  parcels: number;
  longitude: number;
  latitude: number;
};

const PLAN = "https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}@2x.png";
const SENEGAL: [number, number] = [-15.3, 15.2];

/** Carte des foyers : rouge = diagnostics validés, or = même symptôme sans diagnostic. */
export function HotspotMap({ spots }: { spots: Hotspot[] }) {
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!container.current) return;
    let map: MapLibreMap | null = null;
    let cancelled = false;
    void import("maplibre-gl").then(({ default: maplibre }) => {
      if (cancelled || !container.current) return;
      map = new maplibre.Map({
        container: container.current,
        style: {
          version: 8,
          sources: { plan: { type: "raster", tiles: [PLAN], tileSize: 256, attribution: "© OpenStreetMap, © CARTO" } },
          layers: [{ id: "plan", type: "raster", source: "plan" }],
        },
        center: SENEGAL,
        zoom: 6,
        attributionControl: { compact: true },
      });
      map.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
      map.on("load", () => {
        if (!map) return;
        map.addSource("spots", {
          type: "geojson",
          data: {
            type: "FeatureCollection",
            features: spots.map((s) => ({
              type: "Feature",
              geometry: { type: "Point", coordinates: [s.longitude, s.latitude] },
              properties: { ...s, title: `${s.label} · ${s.count} ${s.kind === "confirmed" ? "diagnostic(s)" : "observation(s)"}` },
            })),
          },
        });
        map.addLayer({
          id: "spots",
          type: "circle",
          source: "spots",
          paint: {
            "circle-color": ["match", ["get", "kind"], "confirmed", "#c2410c", "#e8aa17"],
            "circle-opacity": 0.75,
            "circle-stroke-color": "#ffffff",
            "circle-stroke-width": 2,
            "circle-radius": ["interpolate", ["linear"], ["get", "count"], 2, 10, 10, 22, 30, 34],
          },
        });
        map.on("click", "spots", (e) => {
          const f = e.features?.[0];
          if (!f || !map) return;
          const p = f.properties as Record<string, string>;
          new maplibre.Popup({ closeButton: false })
            .setLngLat(e.lngLat)
            .setHTML(
              `<strong>${escape(p.label)}</strong><br>${escape(p.kind === "confirmed" ? "Foyer confirmé" : "Signal à vérifier")} · ${escape(p.count)} sur ${escape(p.parcels)} parcelle(s)${p.zone ? `<br>${escape(p.zone)}` : ""}`,
            )
            .addTo(map);
        });
        map.on("mouseenter", "spots", () => map && (map.getCanvas().style.cursor = "pointer"));
        map.on("mouseleave", "spots", () => map && (map.getCanvas().style.cursor = ""));
        if (spots.length) {
          const xs = spots.map((s) => s.longitude);
          const ys = spots.map((s) => s.latitude);
          map.fitBounds(
            [
              [Math.min(...xs), Math.min(...ys)],
              [Math.max(...xs), Math.max(...ys)],
            ],
            { padding: 80, maxZoom: 11, duration: 0 },
          );
        }
      });
    });
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [spots]);
  return <div ref={container} className="h-[460px] w-full overflow-hidden rounded-2xl bg-subtle" role="img" aria-label="Carte des foyers" />;
}

function escape(value: unknown) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
}
