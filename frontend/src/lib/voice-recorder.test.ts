import { describe, expect, it } from "vitest";

import { MAX_SECONDS, clock, pickMime } from "./voice-recorder";

describe("enregistrement vocal du Web OS", () => {
  it("choisit Opus quand le navigateur le permet, sinon le format suivant", () => {
    expect(pickMime(() => true)).toBe("audio/webm;codecs=opus");
    expect(pickMime((m) => m === "audio/mp4")).toBe("audio/mp4");
    expect(pickMime(() => false)).toBe("");
  });

  it("affiche la durée et plafonne à 2 minutes", () => {
    expect(clock(7.6)).toBe("0:07");
    expect(clock(90)).toBe("1:30");
    expect(MAX_SECONDS).toBe(120);
  });
});
