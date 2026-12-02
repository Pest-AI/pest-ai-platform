import { rainHeights, summaryLine } from "../weather";

describe("météo sur le téléphone", () => {
  it("résume et met à l'échelle comme le Web OS", () => {
    const d = {
      day: "2026-12-01",
      rain_mm: 2,
      tmax_c: 38,
      tmin_c: 21,
      humidity_pct: 40,
      rain_chance_pct: null,
    };
    expect(rainHeights([d, { ...d, rain_mm: 0 }])).toEqual([20, 0]);
    expect(
      summaryLine({
        days: 2,
        rain_total_mm: 2,
        rain_days: 1,
        tmax_avg: 38,
        tmin_avg: 21,
        humidity_avg: 40,
      }),
    ).toBe(
      "2 mm en 1 jour de pluie · max moyen 38 °C · min moyen 21 °C · humidité 40 %",
    );
  });
});
