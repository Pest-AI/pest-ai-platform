import { degrees, greeting, skyOf, sprayHint, todayWeather } from "../home-weather";

const day = (d: string, extra = {}) => ({ day: d, rain_mm: 0, tmax_c: 36, tmin_c: 22, humidity_pct: 40, rain_chance_pct: 10, ...extra });
const base = {
  available: true,
  cell: [16.5, -14.9],
  observed: [],
  forecast: [day("2026-12-31"), day("2027-01-01")],
  forecast_enabled: true,
  summary: {} as never,
  updated_at: null,
  unavailable: false,
  sources: [],
  current: null,
};

describe("météo de l'accueil", () => {
  it("prend la prévision du jour sans conditions du moment", () => {
    const t = todayWeather(base, "2026-12-31")!;
    expect(t).toMatchObject({ temp: 36, high: 36, low: 22, humidity: 40, wind: null, live: false });
    expect(skyOf(t)).toBe("partly");
  });

  it("préfère les conditions du moment", () => {
    const current = { observed_at: "", temperature_c: 31.4, feels_like_c: 33, humidity_pct: 55, wind_kmh: 18, rain_mm: 0, weather_code: 0, label: "Ciel dégagé", stale: false };
    const t = todayWeather({ ...base, current }, "2026-12-31")!;
    expect(t).toMatchObject({ temp: 31.4, humidity: 55, wind: 18, label: "Ciel dégagé", live: true });
    expect(skyOf(t)).toBe("clear");
    expect(sprayHint(t)?.ok).toBe(false); // vent fort
  });

  it("rien sans position ni données", () => {
    expect(todayWeather({ ...base, available: false }, "2026-12-31")).toBeNull();
    expect(todayWeather(null, "2026-12-31")).toBeNull();
  });

  it("repère pour les traitements", () => {
    const rainy = todayWeather({ ...base, forecast: [day("2026-12-31", { rain_chance_pct: 80 })] }, "2026-12-31")!;
    expect(sprayHint(rainy)).toEqual({ ok: false, text: "Pluie probable : reportez traitements et épandages." });
    expect(skyOf(rainy)).toBe("rain");
    const calm = { ...todayWeather(base, "2026-12-31")!, wind: 6 };
    expect(sprayHint(calm)?.ok).toBe(true);
  });

  it("formate les degrés et salue selon l'heure", () => {
    expect(degrees(17.4)).toBe("+17");
    expect(degrees(-2)).toBe("−2");
    expect(degrees(null)).toBe("—");
    expect(greeting(9)).toBe("Bonjour");
    expect(greeting(20)).toBe("Bonsoir");
  });
});
