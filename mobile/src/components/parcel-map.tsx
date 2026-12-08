/**
 * Carte des parcelles (lot 19B). Sur téléphone (application native), on garde la carte
 * vectorielle légère ; la version navigateur (PWA) utilise Leaflet avec un vrai fond de carte :
 * voir `parcel-map.web.tsx`.
 */
import { ParcelSvgMap } from "@/components/parcel-svg-map";
import type { ParcelMapProps } from "@/lib/map";

export function ParcelMap({ parcels, selectedId, onSelect, position, height = 360, still }: ParcelMapProps) {
  return (
    <ParcelSvgMap
      parcels={parcels}
      selectedId={selectedId}
      onSelect={still ? undefined : onSelect}
      position={position}
      height={height}
      radius={still ? 0 : undefined}
      padding={still ? 64 : undefined}
      furrows={still}
    />
  );
}
