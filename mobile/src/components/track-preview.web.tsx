/**
 * Relevé du contour dans le navigateur (PWA) : vraie image satellite, tracé en direct et un
 * personnage qui marche, dont la pointe du repère est exactement la position de l'agent.
 * Sans réseau, les tuiles manquent mais le tracé et le marcheur restent.
 */
import "leaflet/dist/leaflet.css";

import L from "leaflet";
import { useEffect, useRef } from "react";
import { View } from "react-native";

import { WALKER_PATHS } from "@/components/home-art";
import type { Position } from "@/lib/geo";
import type { Fix } from "@/lib/gps-track";
import { BASE_LAYERS } from "@/lib/map";
import { colors } from "@/theme";

const GOLD = "#FFD54F";

/** Animation de marche (une seule feuille de style pour la page). */
function ensureStyle() {
  if (typeof document === "undefined" || document.getElementById("pest-walker-style")) return;
  const style = document.createElement("style");
  style.id = "pest-walker-style";
  style.textContent = `
@keyframes pest-walk { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-3px) } }
@keyframes pest-pulse { 0% { transform: scale(.6); opacity: .7 } 100% { transform: scale(2.4); opacity: 0 } }
.pest-walker-figure { animation: pest-walk .9s ease-in-out infinite; transform-origin: 50% 100%; }
.pest-walker-pulse { animation: pest-pulse 1.8s ease-out infinite; }
@media (prefers-reduced-motion: reduce) { .pest-walker-figure, .pest-walker-pulse { animation: none } }
`;
  document.head.appendChild(style);
}

/** Repère du marcheur : bulle verte à pointe, personnage blanc dedans, point exact sous la pointe. */
function walkerIcon(): L.DivIcon {
  const w = WALKER_PATHS;
  const html = `
<div style="position:relative;width:56px;height:76px">
  <span class="pest-walker-pulse" style="position:absolute;left:21px;bottom:-7px;width:14px;height:14px;border-radius:50%;background:#2F80ED"></span>
  <span style="position:absolute;left:23px;bottom:-5px;width:10px;height:10px;border-radius:50%;background:#2F80ED;border:2px solid #fff;box-sizing:border-box"></span>
  <svg width="56" height="70" viewBox="0 0 56 70" style="position:absolute;left:0;top:0;filter:drop-shadow(0 4px 6px rgba(0,0,0,.35))">
    <path d="M28 68 L18 50 A24 24 0 1 1 38 50 Z" fill="${colors.forest}" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="28" cy="27" r="18" fill="#1F8A55"/>
    <g transform="translate(14 13) scale(1.17)">
      <g class="pest-walker-figure" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="${w.head.cx}" cy="${w.head.cy}" r="${w.head.r}" fill="#fff"/>
        <path d="${w.hat}" stroke="${GOLD}" stroke-width="2.6"/>
        <path d="${w.body}"/><path d="${w.arms}"/><path d="${w.legs}"/>
      </g>
    </g>
  </svg>
</div>`;
  return L.divIcon({ html, className: "pest-walker", iconSize: [56, 76], iconAnchor: [28, 70] });
}

export function TrackPreview({
  points,
  current,
  closed,
  height = 260,
  reference = [],
}: {
  points: Fix[];
  current: Fix | null;
  closed: boolean;
  height?: number;
  reference?: Position[][];
}) {
  const host = useRef<unknown>(null);
  const map = useRef<L.Map | null>(null);
  const track = useRef<L.LayerGroup | null>(null);
  const me = useRef<{ marker: L.Marker; circle: L.Circle } | null>(null);
  const lastCount = useRef(-1);

  useEffect(() => {
    const node = host.current as unknown as HTMLElement | null;
    if (!node || map.current) return;
    ensureStyle();
    // Molette : la page défile (le zoom reste aux doigts et au double-clic).
    const m = L.map(node, { zoomControl: false, attributionControl: true, scrollWheelZoom: false });
    m.attributionControl.setPrefix(false);
    const b = BASE_LAYERS.satellite;
    L.tileLayer(b.url, { attribution: b.attribution, maxZoom: b.maxZoom, crossOrigin: true }).addTo(m);
    m.setView([16.5, -15.0], 9);
    track.current = L.layerGroup().addTo(m);
    map.current = m;
    const t = setTimeout(() => m.invalidateSize(), 50);
    return () => {
      clearTimeout(t);
      m.remove();
      map.current = null;
      me.current = null;
    };
  }, []);

  // Tracé : repères, contour ou ligne en cours, points.
  useEffect(() => {
    const g = track.current;
    if (!g) return;
    g.clearLayers();
    for (const ring of reference) {
      L.polygon(
        ring.map(([lon, lat]) => [lat, lon] as L.LatLngTuple),
        { color: "#fff", weight: 2, fillOpacity: 0.06, dashArray: "6 6" },
      ).addTo(g);
    }
    const ll = points.map((p) => [p.position[1], p.position[0]] as L.LatLngTuple);
    if (closed && ll.length >= 3) L.polygon(ll, { color: GOLD, weight: 4, fillColor: GOLD, fillOpacity: 0.25 }).addTo(g);
    else if (ll.length >= 2) {
      L.polyline(ll, { color: GOLD, weight: 4, lineJoin: "round" }).addTo(g);
      if (ll.length >= 3) L.polyline([ll[ll.length - 1]!, ll[0]!], { color: GOLD, weight: 2, dashArray: "6 8" }).addTo(g);
    }
    ll.forEach((p, i) =>
      L.circleMarker(p, i === 0 ? { radius: 8, color: "#fff", weight: 3, fillColor: colors.forest, fillOpacity: 1 } : { radius: 4, color: colors.forest, weight: 2, fillColor: "#fff", fillOpacity: 1 }).addTo(g),
    );
  }, [points, closed, reference]);

  // Marcheur à la position actuelle, et cadrage.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (current) {
      const here: L.LatLngTuple = [current.position[1], current.position[0]];
      if (!me.current) {
        me.current = {
          circle: L.circle(here, { radius: current.accuracy, color: "#2F80ED", weight: 1, fillColor: "#2F80ED", fillOpacity: 0.12 }).addTo(m),
          marker: L.marker(here, { icon: walkerIcon(), zIndexOffset: 1000, keyboard: false, interactive: false }).addTo(m),
        };
      } else {
        me.current.marker.setLatLng(here);
        me.current.circle.setLatLng(here).setRadius(current.accuracy);
      }
    }
    // Recadrage quand un point s'ajoute (ou au premier signal), et quand l'agent sort du cadre.
    const all: L.LatLngTuple[] = [
      ...points.map((p) => [p.position[1], p.position[0]] as L.LatLngTuple),
      ...reference.flat().map(([lon, lat]) => [lat, lon] as L.LatLngTuple),
      ...(current ? [[current.position[1], current.position[0]] as L.LatLngTuple] : []),
    ];
    if (!all.length) return;
    if (points.length !== lastCount.current) {
      lastCount.current = points.length;
      m.invalidateSize();
      if (all.length === 1) m.setView(all[0]!, 18, { animate: false });
      else m.fitBounds(L.latLngBounds(all), { padding: [56, 56], maxZoom: 18, animate: false });
    } else if (current && !m.getBounds().pad(-0.1).contains([current.position[1], current.position[0]])) {
      // L'agent sort du cadre : on recadre sur le contour ET le marcheur (le tracé reste visible).
      if (all.length === 1) m.panTo(all[0]!, { animate: true });
      else m.fitBounds(L.latLngBounds(all), { padding: [56, 56], maxZoom: 18, animate: true });
    }
  }, [current, points, reference]);

  return (
    <View
      style={{ height, borderRadius: 24, overflow: "hidden", backgroundColor: "#16301F" }}
      accessibilityRole="image"
      accessibilityLabel={`Contour en cours sur la carte satellite : ${points.length} point${points.length > 1 ? "s" : ""}${current ? ", votre position est indiquée par le marcheur" : ", en attente du signal GPS"}`}
    >
      <View ref={host as never} style={{ flex: 1 }} />
    </View>
  );
}
