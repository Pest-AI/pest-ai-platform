import { diagnosticState, plantPartLabel } from "../diagnostics";

describe("diagnostics", () => {
  it("nomme la partie de la plante", () => {
    expect(plantPartLabel("leaf")).toBe("Feuille");
    expect(plantPartLabel("")).toBe("Partie non précisée");
  });

  it("dit à l'agent où en est sa demande", () => {
    expect(
      diagnosticState({
        status: "to_review",
        crop_check: { status: "mismatch" },
      }),
    ).toEqual({ label: "Culture à confirmer", tone: "warning", action: true });
    expect(
      diagnosticState({ status: "to_review", provisional: { issue: "x" } })
        .label,
    ).toBe("Premiers conseils");
    expect(diagnosticState({ status: "analysing" }).label).toBe(
      "Analyse en cours",
    );
    expect(diagnosticState({ status: "validated" }).tone).toBe("success");
    expect(
      diagnosticState({ status: "to_review", crop_check: { status: "ok" } })
        .label,
    ).toBe("Chez l'agronome");
  });
});
