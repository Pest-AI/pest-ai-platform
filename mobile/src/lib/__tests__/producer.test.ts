import {
  activationMessage,
  terrainOrigin,
  groupByParcel,
  telLink,
  topicLabel,
  whatsappLink,
} from "../producer";

const item = (id: string, parcel: string) => ({
  id,
  kind: "stage",
  title: "Votre culture",
  text: "…",
  language: "fr",
  parcel: { id: "p", agroid: "PAI-SN-AAAA1111", local_name: parcel },
  recorded: false,
  audio_seconds: null,
  cycle: "c",
  urgent: false,
});

describe("espace producteur (lot 7)", () => {
  it("prépare les liens d'appel et WhatsApp", () => {
    expect(telLink("+221 77 123 45 67")).toBe("tel:+221771234567");
    expect(whatsappLink("+221771234567", "Bonjour")).toBe(
      "https://wa.me/221771234567?text=Bonjour",
    );
  });

  it("libelle les sujets et regroupe les conseils par parcelle", () => {
    expect(topicLabel("water", "fr")).toBe("Eau, irrigation");
    expect(topicLabel("water", "wo")).toBe("Ndox");
    const groups = groupByParcel([
      item("1", "Champ Nord"),
      item("2", "Jardin"),
      item("3", "Champ Nord"),
    ]);
    expect(groups.map((g) => [g.parcel, g.items.length])).toEqual([
      ["Champ Nord", 2],
      ["Jardin", 1],
    ]);
  });
});

it("prépare le message d'activation avec le lien direct", () => {
  const m = activationMessage("Awa", "+221771234567", "ABCD-EF12");
  expect(m).toContain(
    "https://terrain.pestai.africa/activer?tel=%2B221771234567",
  );
  expect(m).toContain("ABCD-EF12");
});

it("donne le lien de l'environnement où le code a été créé", () => {
  expect(terrainOrigin("https://terrain-staging.pestai.africa")).toBe("https://terrain-staging.pestai.africa");
  expect(terrainOrigin("https://terrain.pestai.africa")).toBe("https://terrain.pestai.africa");
  expect(terrainOrigin("http://localhost:8081")).toBe("http://localhost:8081");
  // Ailleurs (app installée, adresse inconnue) : la production.
  expect(terrainOrigin("https://exemple.org")).toBe("https://terrain.pestai.africa");
  expect(activationMessage("Awa", "+221771234567", "ABCD-EF12", terrainOrigin("https://terrain-staging.pestai.africa"))).toContain(
    "https://terrain-staging.pestai.africa/activer?tel=%2B221771234567",
  );
});
