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

describe("offre choisie sur /offres", () => {
  it("ajoute l'offre à l'objet de la demande", () => {
    const body = contactBody({
      fullName: "Awa Test",
      email: "awa@example.org",
      subject: "Souscrire à une offre",
      message: "Nous voulons suivre nos producteurs sous contrat.",
      source: "contact",
      offer: "agro-industrie",
    });
    expect(body.subject).toBe("Souscrire à une offre : Mbay (agro-industrie)");
    expect(body.kind).toBe("contact");
    expect(body.subject.length).toBeLessThanOrEqual(80);
  });
});
