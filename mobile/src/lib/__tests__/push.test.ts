import { isIos, keyBytes } from "../push";

describe("alertes sur le téléphone", () => {
  it("décode la clé publique VAPID", () => {
    const bytes = keyBytes("BAEC_w");
    expect(Array.from(bytes)).toEqual([4, 1, 2, 255]);
  });

  it("reconnaît un iPhone", () => {
    expect(
      isIos("Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X)"),
    ).toBe(true);
    expect(isIos("Mozilla/5.0 (Linux; Android 13; SM-A145F)")).toBe(false);
  });
});
