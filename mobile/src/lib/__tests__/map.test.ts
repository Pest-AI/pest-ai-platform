import { BASE_LAYERS, countByFilter, directionsUrl, filterParcels } from "../map";
import type { CachedParcel } from "../parcel-cache";

const parcel = (id: string, status: string): CachedParcel => ({
  id,
  agroid: null,
  local_name: id,
  status,
  area_m2: null,
  validation_status: null,
  centroid: null,
  operator_name: null,
  geometry: null,
});
const all = [parcel("a", "active"), parcel("b", "active"), parcel("c", "pending_validation"), parcel("d", "draft")];

describe("filtres de la carte", () => {
  it("garde tout avec « Toutes »", () => {
    expect(filterParcels(all, "all")).toHaveLength(4);
  });
  it("filtre par statut", () => {
    expect(filterParcels(all, "active").map((p) => p.id)).toEqual(["a", "b"]);
    expect(filterParcels(all, "check").map((p) => p.id)).toEqual(["c"]);
    expect(filterParcels(all, "draft").map((p) => p.id)).toEqual(["d"]);
  });
  it("compte chaque filtre", () => {
    expect(countByFilter(all)).toEqual({ all: 4, active: 2, check: 1, draft: 1 });
  });
});

describe("itinéraire", () => {
  it("met la latitude avant la longitude", () => {
    expect(directionsUrl([-15.123456789, 16.5])).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=16.500000,-15.123457&travelmode=walking",
    );
  });
});

describe("fonds de carte", () => {
  it("utilise les mêmes fournisseurs que le Web OS", () => {
    expect(BASE_LAYERS.plan.url).toContain("basemaps.cartocdn.com");
    expect(BASE_LAYERS.satellite.url).toContain("server.arcgisonline.com");
  });
});
