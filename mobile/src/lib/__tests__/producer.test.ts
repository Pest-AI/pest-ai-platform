import { groupByParcel, telLink, topicLabel, whatsappLink } from "../producer";

const item = (id: string, parcel: string) => ({
  id,
  kind: "stage",
  title: "Votre culture",
  text: "…",
  language: "fr",
  parcel: { id: "p", agroid: "PAI-SN-AAAA1111", local_name: parcel },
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
