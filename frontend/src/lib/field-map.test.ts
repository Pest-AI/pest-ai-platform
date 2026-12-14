import { describe, expect, it } from "vitest";

import { countStates, cropColors, followByParcel } from "./field-map";

const row = (id: string, extra: Partial<Parameters<typeof followByParcel>[0][number]> = {}) => ({
  parcel: { id },
  crop: "Oignon",
  stage: "Croissance",
  operator: "Awa Diop",
  counts: { total: 6, done: 2, skipped: 0, late: 0, key_late: 0 },
  next_step: null,
  delays: [],
  ...extra,
});

describe("avancement des parcelles sur la carte", () => {
  it("classe à jour, en retard et diagnostic ouvert", () => {
    const follow = followByParcel(
      [
        row("a"),
        row("b", { counts: { total: 6, done: 1, skipped: 0, late: 1, key_late: 0 } }),
        row("c"),
        row("d", { delays: [{ severity: "warning", label: "Semis en retard" }] }),
      ],
      { c: 1 },
    );
    expect(follow.a?.state).toBe("on_track");
    expect(follow.b?.state).toBe("late");
    expect(follow.c?.state).toBe("diagnostic");
    expect(follow.d?.delays).toEqual(["Semis en retard"]);
    expect(countStates(follow)).toEqual({ diagnostic: 1, late: 2, on_track: 1, no_cycle: 0 });
  });

  it("garde le cycle le plus préoccupant d'une parcelle", () => {
    const follow = followByParcel(
      [row("a", { counts: { total: 4, done: 0, skipped: 0, late: 2, key_late: 1 } }), row("a", { crop: "Tomate" })],
      {},
    );
    expect(follow.a?.state).toBe("late");
    expect(follow.a?.crop).toBe("Oignon");
  });

  it("montre un diagnostic ouvert même sans cycle en cours", () => {
    expect(followByParcel([], { z: 2 }).z).toMatchObject({ state: "diagnostic", openDiagnostics: 2 });
  });

  it("ignore les retards seulement informatifs", () => {
    expect(followByParcel([row("a", { delays: [{ severity: "info", label: "Semé hors fenêtre" }] })], {}).a?.state).toBe(
      "on_track",
    );
  });
});

describe("couleurs des cultures", () => {
  it("donne une couleur stable par culture, triée par nom", () => {
    const follow = followByParcel(
      [row("a", { crop: "Tomate" }), row("b", { crop: "Oignon" }), row("c", { crop: "Tomate" })],
      {},
    );
    const colors = cropColors(follow);
    expect(Object.keys(colors)).toEqual(["Oignon", "Tomate"]);
    expect(colors.Oignon).not.toBe(colors.Tomate);
  });
});
