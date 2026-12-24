import { describe, expect, it } from "vitest";

import { scrub, scrubEvent } from "./sentry-scrub";

describe("suivi des erreurs : aucune donnée personnelle", () => {
  it("masque téléphones, e-mails et jetons", () => {
    const out = scrub("Échec +221 77 000 11 22 awa@example.sn token=abc123");
    expect(out).not.toContain("77 000");
    expect(out).not.toContain("awa@");
    expect(out).not.toContain("abc123");
  });

  it("retire la requête et garde seulement l'identifiant de l'utilisateur", () => {
    const event = scrubEvent({
      type: undefined,
      request: {
        url: "https://app.pestai.africa/producteurs?telephone=770001111",
        data: { pin: "1234" },
        cookies: { access: "x" },
        headers: { Authorization: "Bearer x" },
      },
      user: { id: "7", email: "awa@example.sn" },
      breadcrumbs: [{ message: "awa@example.sn", data: { a: 1 } }],
    });
    expect(event.request?.data).toBeUndefined();
    expect(event.request?.cookies).toBeUndefined();
    expect(event.request?.headers).toEqual({});
    expect(event.request?.url).toBe("https://app.pestai.africa/producteurs");
    expect(event.user).toEqual({ id: "7" });
    expect(event.breadcrumbs?.[0]?.message).toBe("[e-mail]");
    expect(event.breadcrumbs?.[0]?.data).toBeUndefined();
  });
});
