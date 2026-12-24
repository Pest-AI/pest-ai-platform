import { describe, expect, it } from "vitest";
import { step1Schema, step2Schema } from "@/lib/suppliers";

const base = {
  companyName: "Agro SN",
  legalForm: "SARL",
  agroZone: "Niayes",
  region: "Thiès",
  representativeName: "Awa Diop",
  representativeRole: "Gérante",
  email: "a@b.sn",
  phone: "+221 77 000 00 00",
  website: "",
};

describe("supplier form", () => {
  it("accepts only listed company types and agro-ecological zones", () => {
    expect(step1Schema.safeParse(base).success).toBe(true);
    expect(step1Schema.safeParse({ ...base, legalForm: "Société X" }).success).toBe(false);
    expect(step1Schema.safeParse({ ...base, agroZone: "Dakar centre" }).success).toBe(false);
  });
  it("requires at least one crop and one covered zone from the lists", () => {
    const s2 = {
      supplierType: "Fabricant",
      productCategories: ["Semences"],
      brands: "Marque",
      targetCrops: ["Riz"],
      coverageZones: ["Casamance"],
      activityDescription: "x".repeat(40),
    };
    expect(step2Schema.safeParse(s2).success).toBe(true);
    expect(step2Schema.safeParse({ ...s2, targetCrops: [] }).success).toBe(false);
    expect(step2Schema.safeParse({ ...s2, coverageZones: ["Ailleurs"] }).success).toBe(false);
  });
});
