import { orderStops, tourLength, tourUrl } from "../tour";

const a = { id: "a", centroid: [-14.9, 16.6] as [number, number] };
const b = { id: "b", centroid: [-14.8, 16.6] as [number, number] };
const c = { id: "c", centroid: [-14.7, 16.6] as [number, number] };
const none = { id: "x", centroid: null };

describe("tournée du jour", () => {
  it("passe toujours par l'arrêt le plus proche", () => {
    expect(orderStops([c, none, a, b], [-14.95, 16.6]).map((s) => s.id)).toEqual(["a", "b", "c", "x"]);
    expect(orderStops([c, a, b], [-14.65, 16.6]).map((s) => s.id)).toEqual(["c", "b", "a"]);
  });
  it("mesure la tournée", () => {
    const d = tourLength([a, b, c], null);
    expect(d).toBeGreaterThan(20000);
    expect(d).toBeLessThan(22000);
  });
  it("prépare le lien d'itinéraire", () => {
    expect(tourUrl([a, b, c], [-15, 16.5])).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=16.600000,-14.700000&travelmode=driving&origin=16.500000,-15.000000&waypoints=16.600000,-14.900000%7C16.600000,-14.800000",
    );
    expect(tourUrl([none], null)).toBeNull();
  });
});
