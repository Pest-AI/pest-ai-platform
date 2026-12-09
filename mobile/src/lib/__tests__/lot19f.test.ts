import type { SoilAssessment } from "../crop-intents";
import { cropsSummary, pilotCrops, seasonForMonth, setSowing, sowingMonths, toggleCrop } from "../pilot-crops";
import {
  EMPTY_PRODUCER,
  cardText,
  consentPayload,
  duplicateQuery,
  identityError,
  phoneE164,
  producerPayload,
  smsLink,
} from "../producer-enrol";
import { dayBadge, findingsLine, gauge, headline, nextSowing, prepSteps, stateTone } from "../soil-view";

const awa = { ...EMPTY_PRODUCER, first: "Awa", last: "Diop", locality: "Guédé" };
const consents = { dataUse: true as const, sms: true, coopSharing: false, photo: true };

describe("nouveau producteur : identité", () => {
  it("exige prénom et nom, contrôle l'année, le ménage et le téléphone", () => {
    expect(identityError(EMPTY_PRODUCER)).toBe("Indiquez le prénom et le nom.");
    expect(identityError(awa)).toBeNull();
    expect(identityError({ ...awa, year: "1850" }, 2026)).toMatch(/Année/);
    expect(identityError({ ...awa, year: "2020" }, 2026)).toMatch(/Année/);
    expect(identityError({ ...awa, household: "3", workers: "5" })).toMatch(/actifs/);
    expect(identityError({ ...awa, phone: "77 123 45" })).toMatch(/9 chiffres/);
    expect(identityError({ ...awa, phone: "77 123 45 67" })).toBeNull();
    expect(identityError({ ...awa, phone: "+33 6 12 34 56 78" })).toBeNull();
  });

  it("cherche les doublons par téléphone complet, ou par nom et village", () => {
    expect(duplicateQuery({ ...EMPTY_PRODUCER, phone: "77 123" })).toBeNull();
    expect(duplicateQuery({ ...EMPTY_PRODUCER, phone: "77 123 45 67" })).toEqual({ phone: "+221771234567" });
    expect(duplicateQuery(awa)).toEqual({ first_name: "Awa", last_name: "Diop", locality: "Guédé" });
    expect(duplicateQuery({ ...awa, locality: "" })).toBeNull();
  });

  it("prépare l'enregistrement et les accords", () => {
    const body = producerPayload({ ...awa, phone: "771234567", sex: "female", year: "1985" }, consents);
    expect(body).toMatchObject({ phone_number: "+221771234567", sms_consent: true, sex: "female", birth_year: 1985, confirm_new: false });
    expect(producerPayload(awa, consents, true)).toMatchObject({ phone_number: "", sms_consent: false, sex: "unspecified", confirm_new: true });
    expect(phoneE164("12")).toBe("");
    const c = consentPayload(consents, false, { data: "AAA", mime: "audio/webm", seconds: 4 });
    expect(c).toMatchObject({ data_use: true, sms: false, coop_sharing: false, audio: { seconds: 4 } });
    expect(consentPayload(consents, true)).not.toHaveProperty("audio");
  });

  it("rédige le SMS de la carte", () => {
    const text = cardText("Awa", "PRD-SN-4K7M2X9Q", "Coop Guédé");
    expect(text).toContain("PRD-SN-4K7M2X9Q");
    expect(text).toContain("chez Coop Guédé");
    expect(smsLink("+221771234567", "a b")).toBe("sms:+221771234567?body=a%20b");
  });
});

describe("cultures du pilote", () => {
  it("garde les cinq cultures du pilote, dans l'ordre", () => {
    const ref = [
      { code: "maize", name_fr: "Maïs" },
      { code: "sorghum", name_fr: "Sorgho" },
      { code: "rice", name_fr: "Riz" },
      { code: "onion", name_fr: "Oignon" },
    ];
    expect(pilotCrops(ref).map((c) => c.code)).toEqual(["rice", "onion", "maize"]);
    expect(pilotCrops(null)).toHaveLength(5);
  });

  it("déduit la saison du mois de semis", () => {
    expect(seasonForMonth(8)).toBe("rainy");
    expect(seasonForMonth(12)).toBe("cold_dry");
    expect(seasonForMonth(1)).toBe("cold_dry");
    expect(seasonForMonth(4)).toBe("hot_dry");
  });

  it("propose les quatre prochains mois et les applique à toutes les cultures", () => {
    const months = sowingMonths(new Date(2026, 11, 8));
    expect(months.map((m) => m.label)).toEqual(["Déc.", "Janv.", "Févr.", "Mars"]);
    expect(months[1]?.value).toBe("2027-01-15");
    let plans = toggleCrop([], "onion");
    plans = setSowing(plans, "2027-01-15");
    plans = toggleCrop(plans, "tomato");
    expect(plans).toEqual([
      { crop: "onion", season: "cold_dry", sowing: "2027-01-15" },
      { crop: "tomato", season: "cold_dry", sowing: "2027-01-15" },
    ]);
    expect(cropsSummary(plans, { onion: "Oignon", tomato: "Tomate" })).toBe("Oignon, tomate · janvier");
    expect(toggleCrop(plans, "onion").map((p) => p.crop)).toEqual(["tomato"]);
    expect(cropsSummary([], {})).toBe("Pas encore décidé");
  });
});

const step = (code: string, days: number | null, dose = false) => ({
  code,
  days_before_sowing: days,
  title: code,
  detail: "",
  due_date: null,
  dose: dose ? { product: "Gypse", per_hectare: "2,5 t", for_parcel: "1,2 t", instructions: "", source: "", validated: true } : null,
});

function assessment(patch: Partial<SoilAssessment> = {}): SoilAssessment {
  return {
    status: "ok",
    zone: null,
    sector: "",
    area_ha: "0.48",
    review: null,
    basis: "",
    measured_at: null,
    points: 3,
    method: "field_kit",
    device_model: "",
    reliability: null,
    parameters: [],
    findings: [],
    preparation: [],
    crops: [],
    pending_validation: false,
    disclaimer: "",
    ...patch,
  } as SoilAssessment;
}

describe("lecture du bilan de sol", () => {
  it("résume le résultat en une ligne", () => {
    expect(headline(assessment({ status: "no_measure" })).title).toBe("Pas encore de mesure");
    expect(headline(assessment()).title).toBe("Prêt à semer");
    const two = assessment({ preparation: [step("gypsum", 30, true), step("leaching", 21), step("npk", 0)] as never });
    expect(headline(two)).toEqual({ title: "Prêt après 2 corrections", tone: "warning" });
    const bad = assessment({ crops: [{ suitability: "unsuitable", preparation: [] }] as never });
    expect(headline(bad).tone).toBe("danger");
  });

  it("ordonne les étapes, sans doublon, et les badges", () => {
    const a = assessment({
      crops: [
        { crop: { code: "onion" }, preparation: [step("compost", 15), step("gypsum", 30)] },
        { crop: { code: "tomato" }, preparation: [step("gypsum", 30), step("npk", 0)] },
      ] as never,
    });
    expect(prepSteps(a).map((s) => s.code)).toEqual(["gypsum", "compost", "npk"]);
    expect(prepSteps(a, "tomato").map((s) => s.code)).toEqual(["gypsum", "npk"]);
    expect([dayBadge(30), dayBadge(0), dayBadge(null)]).toEqual(["J-30", "Semis", "Après"]);
  });

  it("place la valeur et la bande idéale sur la jauge", () => {
    const g = gauge({ value: "8.4", ideal_min: "6", ideal_max: "7.5", alert_low: "5", alert_high: "8.5" } as never);
    expect(g).not.toBeNull();
    expect(g!.band[0]).toBeLessThan(g!.band[1]);
    expect(g!.pos).toBeGreaterThan(g!.band[1]);
    expect(gauge({ value: "8", ideal_min: null, ideal_max: null } as never)).toBeNull();
    expect([stateTone("ideal"), stateTone("watch_high"), stateTone("critical_low"), stateTone("unknown")]).toEqual([
      "success",
      "warning",
      "danger",
      "neutral",
    ]);
  });

  it("met les constats graves en premier et trouve le semis le plus proche", () => {
    const a = assessment({
      findings: [
        { code: "a", severity: "info", title: "Info" },
        { code: "b", severity: "critical", title: "Sel probable" },
        { code: "c", severity: "warning", title: "Sol alcalin" },
      ] as never,
      crops: [{ planned_sowing_date: "2027-02-15" }, { planned_sowing_date: "2027-01-20" }, { planned_sowing_date: null }] as never,
    });
    expect(findingsLine(a)).toBe("Sel probable · Sol alcalin");
    expect(nextSowing(a)).toMatch(/20 janv/);
  });
});
