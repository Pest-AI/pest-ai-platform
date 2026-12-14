import { describe, expect, it } from "vitest";

import { outlinePath } from "./parcel-outline";

describe("contour de parcelle en SVG", () => {
  it("cadre un carré dans la vignette, nord en haut", () => {
    const square = {
      type: "Polygon",
      coordinates: [
        [
          [0, 0],
          [0.001, 0],
          [0.001, 0.001],
          [0, 0.001],
          [0, 0],
        ],
      ],
    };
    expect(outlinePath(square, 100, 10)).toBe(
      "M10 90 L90 90 L90 10 L10 10 L10 90 Z",
    );
  });

  it("rien sans contour", () => {
    expect(outlinePath(null)).toBeNull();
    expect(outlinePath({ type: "Point", coordinates: [0, 0] })).toBeNull();
  });
});
