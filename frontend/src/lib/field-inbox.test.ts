import { describe, expect, it } from "vitest";

import { ageLabel, buildInbox } from "./field-inbox";

describe("suivi terrain unifié", () => {
  it("réunit les sources, le plus ancien d'abord, avec l'écran où agir", () => {
    const items = buildInbox({
      help: [
        {
          id: "h1",
          producer: { name: "Mamadou Diallo" },
          parcel: { local_name: "Casier 12" },
          topic_label: "Plante malade ou ravageurs",
          has_audio: true,
          created_at: "2026-12-11T09:00:00Z",
        },
      ],
      declarations: [
        {
          id: "d1",
          kind: "harvest",
          producer: { name: "Aïssatou Bâ" },
          crop: "Oignon",
          field: "Casier 3",
          quantity_kg: "2100.4",
          step_title: "",
          created_at: "2026-12-14T08:00:00Z",
        },
      ],
      diagnostics: [
        { id: "g1", status: "to_review", parcel: { local_name: "Casier 7", agroid: null }, crop: "Oignon", waiting_label: "", created_at: "2026-12-13T08:00:00Z" },
        { id: "g2", status: "validated", parcel: null, crop: null, waiting_label: "", created_at: "2026-12-01T08:00:00Z" },
      ],
      conflicts: null,
    });
    expect(items.map((i) => i.id)).toEqual(["h1", "g1", "d1"]);
    expect(items[0]).toMatchObject({ title: "Demande d'aide, message vocal : plante malade ou ravageurs", action: "Écouter" });
    expect(items[2]?.title).toBe(`Récolte déclarée : ${(2100).toLocaleString("fr-FR")} kg, à confirmer`);
    expect(items[1]?.href).toBe("/diagnostics/g1");
  });

  it("dit depuis quand, en retard au-delà de 48 h", () => {
    const now = new Date("2026-12-14T12:00:00Z");
    expect(ageLabel("2026-12-14T09:00:00Z", now)).toEqual({ label: "Il y a 3 h", late: false });
    expect(ageLabel("2026-12-13T09:00:00Z", now).label).toBe("Depuis hier");
    expect(ageLabel("2026-12-11T09:00:00Z", now)).toEqual({ label: "Depuis 3 jours", late: true });
  });
});
