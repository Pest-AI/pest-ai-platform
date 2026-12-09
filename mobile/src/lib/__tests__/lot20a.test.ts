import { asLang } from "../producer-lang";
import { adviceOfDay, kmh, pct, seasonNow, sky } from "../producer-home";

describe("accueil du producteur", () => {
  it("traduit le code météo en ciel simple", () => {
    expect([sky(null), sky(0), sky(1), sky(3), sky(45), sky(61), sky(81), sky(95)]).toEqual([
      "sun",
      "sun",
      "sun",
      "cloud",
      "cloud",
      "rain",
      "rain",
      "storm",
    ]);
  });

  it("donne la saison du moment", () => {
    expect(seasonNow(new Date(2026, 11, 9))).toBe("Contre-saison froide");
    expect(seasonNow(new Date(2026, 7, 1))).toMatch(/Hivernage/i);
    expect(seasonNow(new Date(2026, 3, 1))).toBe("Contre-saison chaude");
  });

  it("met en avant un conseil urgent", () => {
    const items = [
      { id: "a", urgent: false },
      { id: "b", urgent: true },
    ];
    expect(adviceOfDay(items)?.id).toBe("b");
    expect(adviceOfDay([{ id: "a", urgent: false }])?.id).toBe("a");
    expect(adviceOfDay([])).toBeNull();
  });

  it("arrondit l'humidité et le vent", () => {
    expect([pct(27.6), pct(null), kmh(13.8), kmh(undefined)]).toEqual(["28 %", "—", "14", "—"]);
    expect([asLang("wo"), asLang("ff"), asLang(null)]).toEqual(["wo", "fr", "fr"]);
  });
});
