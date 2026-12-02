import { describe, expect, it } from "vitest";

import { dayLabel, mm, rainHeights, summaryLine } from "./weather";

const day = (rain: number | null) => ({
  day: "2026-12-01",
  rain_mm: rain,
  tmax_c: 38,
  tmin_c: 21,
  humidity_pct: 40,
  rain_chance_pct: null,
});

describe("météo", () => {
  it("met la pluie à l'échelle sans exagérer les petites pluies", () => {
    expect(rainHeights([day(0), day(2), day(null)])).toEqual([0, 20, 0]);
    expect(rainHeights([day(40), day(10)])).toEqual([100, 25]);
  });

  it("résume les 14 jours en une phrase", () => {
    expect(
      summaryLine({
        days: 14,
        rain_total_mm: 12.3,
        rain_days: 3,
        tmax_avg: 38.4,
        tmin_avg: 21.6,
        humidity_avg: 40.2,
      }),
    ).toBe(
      "12,3 mm en 3 jours de pluie · max moyen 38 °C · min moyen 22 °C · humidité 40 %",
    );
    expect(
      summaryLine({
        days: 3,
        rain_total_mm: 0,
        rain_days: 0,
        tmax_avg: null,
        tmin_avg: null,
        humidity_avg: null,
      }),
    ).toBe("pas de pluie");
    expect(
      summaryLine({
        days: 0,
        rain_total_mm: null,
        rain_days: 0,
        tmax_avg: null,
        tmin_avg: null,
        humidity_avg: null,
      }),
    ).toBe("");
    expect(mm(null)).toBe("—");
    expect(dayLabel("2026-12-02")).toEqual({ weekday: "mer.", day: "2" });
  });
});
