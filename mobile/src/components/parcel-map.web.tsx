/**
 * Carte des parcelles dans le navigateur (lot 19B) : Leaflet, fond plan ou satellite (mêmes
 * fournisseurs que le Web OS), contours colorés par statut, un repère par parcelle, position
 * de l'agent. Sans réseau, les tuiles manquent mais les contours et les repères restent.
 */
import "leaflet/dist/leaflet.css";

import L from "leaflet";
import { useEffect, useRef } from "react";
import { View } from "react-native";

import { BASE_LAYERS, type ParcelMapProps } from "@/lib/map";
import type { CachedParcel } from "@/lib/parcel-cache";
import { STATUS_COLORS } from "@/lib/parcel-labels";
import { colors } from "@/theme";

/** Icône du repère selon le statut (tracés Lucide : pousse, horloge, crayon). */
const PIN_ICONS: Record<string, string> = {
  active: '<path d="M7 20h10"/><path d="M10 20c5.5-2.5.8-6.4 3-10"/><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z"/><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z"/>',
  pending_validation: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  draft: '<path d="M21.2 6.8a1 1 0 0 0-4-4L3.8 16.2a2 2 0 0 0-.5.8l-1.3 4.4a.5.5 0 0 0 .6.6l4.4-1.3a2 2 0 0 0 .8-.5z"/>',
};

/** Repère rond numéroté (tournée du jour) : le numéro de passage, ou ✓ / ! pour faites et alertes. */
function labelIcon(label: { text: string; color: string }, selected: boolean): L.DivIcon {
  const size = selected ? 50 : 40;
  const html = `<span style="display:flex;width:${size}px;height:${size}px;border-radius:50%;background:${label.color};color:#fff;align-items:center;justify-content:center;box-sizing:border-box;border:3px solid #fff;box-shadow:0 4px 10px rgba(11,25,41,.3);font:600 ${selected ? 19 : 16}px Outfit_600SemiBold,system-ui,sans-serif">${label.text.replace(/[<>&"]/g, "")}</span>`;
  return L.divIcon({ html, className: "pest-pin", iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
}

function pinIcon(p: CachedParcel, selected: boolean, tint?: string): L.DivIcon {
  const color = tint ?? STATUS_COLORS[p.status] ?? colors.muted;
  const ink = !tint && p.status === "pending_validation" ? colors.night : "#fff";
  const size = selected ? 48 : 38;
  const glyph = PIN_ICONS[p.status] ?? PIN_ICONS.draft;
  const ring = selected ? "box-shadow:0 0 0 4px #fff,0 6px 16px rgba(11,25,41,.35)" : "border:2px solid #fff;box-shadow:0 4px 10px rgba(11,25,41,.3)";
  const html = `<span style="display:flex;width:${size}px;height:${size}px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${color};align-items:center;justify-content:center;box-sizing:border-box;${ring}"><svg style="transform:rotate(45deg)" width="${Math.round(size * 0.46)}" height="${Math.round(size * 0.46)}" viewBox="0 0 24 24" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${glyph}</svg></span>`;
  return L.divIcon({ html, className: "pest-pin", iconSize: [size, size], iconAnchor: [size / 2, size * 1.2] });
}

export function ParcelMap({ parcels, selectedId, onSelect, position, accuracy, base = "plan", height, fitKey, still, labels, tints, creditOffset = 40 }: ParcelMapProps) {
  const host = useRef<unknown>(null);
  const map = useRef<L.Map | null>(null);
  const tiles = useRef<L.TileLayer | null>(null);
  const shapes = useRef<L.LayerGroup | null>(null);
  const me = useRef<L.LayerGroup | null>(null);
  const fitted = useRef<string | null>(null);
  const select = useRef(onSelect);
  select.current = onSelect;

  // Création de la carte, une fois.
  useEffect(() => {
    const node = host.current as unknown as HTMLElement | null;
    if (!node || map.current) return;
    const m = L.map(node, {
      zoomControl: false,
      attributionControl: true,
      dragging: !still,
      scrollWheelZoom: !still,
      doubleClickZoom: !still,
      touchZoom: !still,
      boxZoom: false,
      keyboard: !still,
    });
    m.attributionControl.setPrefix(false);
    // Mini-carte d'une fiche : la feuille blanche recouvre le bas, l'attribution remonte au-dessus.
    const credit = m.attributionControl.getContainer();
    if (still && credit) {
      credit.style.marginBottom = `${creditOffset}px`;
      // Petite vue (carte de visite) : crédit discret pour laisser la place aux badges.
      if (creditOffset === 0) {
        credit.style.fontSize = "9px";
        credit.style.lineHeight = "12px";
        credit.style.padding = "0 4px";
      }
    }
    m.setView([16.5, -15.0], 9); // Vallée du fleuve, avant le cadrage sur les parcelles
    m.on("click", () => select.current?.(null));
    shapes.current = L.layerGroup().addTo(m);
    me.current = L.layerGroup().addTo(m);
    map.current = m;
    // La taille du conteneur n'est connue qu'après la mise en page.
    const t = setTimeout(() => m.invalidateSize(), 50);
    return () => {
      clearTimeout(t);
      m.remove();
      map.current = null;
    };
  }, [still, creditOffset]);

  // Fond de carte.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    tiles.current?.remove();
    const b = BASE_LAYERS[base];
    tiles.current = L.tileLayer(b.url, { attribution: b.attribution, maxZoom: b.maxZoom, subdomains: "abcd", crossOrigin: true }).addTo(m);
    tiles.current.bringToBack();
  }, [base]);

  // Contours et repères.
  useEffect(() => {
    const m = map.current;
    const g = shapes.current;
    if (!m || !g) return;
    g.clearLayers();
    const bounds = L.latLngBounds([]);
    for (const p of parcels) {
      const tint = tints?.[p.id];
      const color = tint ?? STATUS_COLORS[p.status] ?? colors.muted;
      const isSel = p.id === selectedId;
      if (p.geometry) {
        // Couche culture ou végétation : remplissage plus franc, contour blanc pour rester lisible sur le satellite.
        // Vue figée d'une carte de visite : contour franc, image satellite visible dessous.
        const style = still && tint
          ? { color: tint, weight: 3, fillColor: tint, fillOpacity: 0.12 }
          : tint
          ? { color: isSel ? "#fff" : color, weight: isSel ? 4 : 2, fillColor: color, fillOpacity: isSel ? 0.7 : 0.55 }
          : { color, weight: isSel ? 4 : 2.5, fillColor: color, fillOpacity: isSel ? 0.35 : 0.22 };
        const layer = L.geoJSON(p.geometry as GeoJSON.MultiPolygon, {
          style,
        });
        if (!still) layer.on("click", (e) => {
          L.DomEvent.stopPropagation(e);
          select.current?.(p);
        });
        layer.addTo(g);
        bounds.extend(layer.getBounds());
      }
      if (p.centroid && !still) {
        const [lon, lat] = p.centroid;
        const marker = L.marker([lat, lon], {
          icon: labels?.[p.id] ? labelIcon(labels[p.id]!, isSel) : pinIcon(p, isSel, tint),
          zIndexOffset: isSel ? 1000 : 0,
          title: `${p.local_name || "Parcelle"}${p.agroid ? ` · ${p.agroid}` : ""}`,
          keyboard: true,
        });
        marker.on("click", (e) => {
          L.DomEvent.stopPropagation(e);
          select.current?.(p);
        });
        marker.addTo(g);
        bounds.extend([lat, lon]);
      } else if (p.centroid) {
        bounds.extend([p.centroid[1], p.centroid[0]]);
        // Vue figée sans contour : un point au lieu de la parcelle.
        if (still && !p.geometry) L.circleMarker([p.centroid[1], p.centroid[0]], { radius: 9, color: "#fff", weight: 3, fillColor: tint ?? color, fillOpacity: 1 }).addTo(g);
      }
    }
    // Recadrage : au premier affichage et quand le filtre ou la recherche change.
    const key = fitKey ?? "init";
    if (fitted.current !== key && bounds.isValid()) {
      m.fitBounds(bounds, { padding: still ? [16, 16] : [48, 48], maxZoom: 18 });
      fitted.current = key;
    }
  }, [parcels, selectedId, fitKey, still, labels, tints]);

  // Position de l'agent (point bleu et cercle de précision).
  useEffect(() => {
    const g = me.current;
    if (!g) return;
    g.clearLayers();
    if (!position) return;
    const ll: L.LatLngExpression = [position[1], position[0]];
    if (accuracy) L.circle(ll, { radius: accuracy, color: "#2F7ED8", weight: 1, fillColor: "#2F7ED8", fillOpacity: 0.12 }).addTo(g);
    L.circleMarker(ll, { radius: 8, color: "#fff", weight: 3, fillColor: "#2F7ED8", fillOpacity: 1 }).addTo(g);
    // « Ma position » : la carte vient sur l'agent.
    map.current?.setView(ll, Math.max(map.current.getZoom(), 15), { animate: true });
  }, [position, accuracy]);

  // Centrer sur la parcelle choisie (sans changer le zoom).
  useEffect(() => {
    const m = map.current;
    const p = parcels.find((x) => x.id === selectedId);
    if (m && p?.centroid && !still) m.panTo([p.centroid[1], p.centroid[0]], { animate: true });
  }, [selectedId, parcels, still]);

  return <View ref={host as never} style={{ flex: height ? undefined : 1, height, backgroundColor: "#E6EDD9" }} accessibilityLabel="Carte des parcelles" />;
}
