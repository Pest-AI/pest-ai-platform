import { clock, pickMime } from "../voice-recorder";

describe("message vocal", () => {
  it("affiche la durée", () => {
    expect(clock(7.8)).toBe("0:07");
    expect(clock(90)).toBe("1:30");
    expect(clock(-2)).toBe("0:00");
  });

  it("choisit le premier format pris en charge", () => {
    expect(pickMime((m) => m.startsWith("audio/mp4"))).toBe("audio/mp4");
    expect(pickMime((m) => m === "audio/webm;codecs=opus")).toBe(
      "audio/webm;codecs=opus",
    );
    expect(pickMime(() => false)).toBe("");
  });
});
