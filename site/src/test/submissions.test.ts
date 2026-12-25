import { describe, expect, it } from "vitest";
import { contactBody, errorMessage, OFFLINE_MESSAGE } from "@/lib/submissions";

const base = {
  fullName: "Awa Test",
  email: "awa@example.org",
  message: "Nous voulons une démonstration.",
  source: "contact" as const,
};

describe("envoi des formulaires", () => {
  it("une demande de démo part avec le bon type et l'accord", () => {
    const body = contactBody({ ...base, subject: "Demander une démonstration" });
    expect(body.kind).toBe("demo");
    expect(body.consent).toBe(true);
    expect(body.website).toBe("");
  });

  it("un autre objet part comme message de contact", () => {
    expect(contactBody({ ...base, subject: "Partenariat" }).kind).toBe("contact");
  });

  it("traduit les erreurs de l'API", () => {
    expect(errorMessage(429, null)).toMatch(/Trop de demandes/);
    expect(errorMessage(503, null)).toBe(OFFLINE_MESSAGE);
    expect(errorMessage(400, { email: ["Saisissez une adresse e-mail valide."] })).toBe(
      "Saisissez une adresse e-mail valide.",
    );
  });
});
