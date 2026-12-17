import { describe, expect, it } from "vitest";

import { apiBaseUrl } from "@/lib/config";

describe("serveur API du Web OS", () => {
  it("suit l'environnement Vercel : production ou staging, sans réglage", () => {
    expect(apiBaseUrl({ VERCEL_ENV: "production" })).toBe(
      "https://api.pestai.africa",
    );
    expect(apiBaseUrl({ VERCEL_ENV: "preview" })).toBe(
      "https://api-staging.pestai.africa",
    );
    // Une variable mal réglée dans Vercel ne peut plus brancher le staging sur la production.
    expect(
      apiBaseUrl({
        VERCEL_ENV: "preview",
        API_BASE_URL: "https://api.pestai.africa",
      }),
    ).toBe("https://api-staging.pestai.africa");
  });

  it("hors Vercel : la variable du poste, sinon l'API locale", () => {
    expect(
      apiBaseUrl({ API_BASE_URL: "https://api-staging.pestai.africa/ " }),
    ).toBe("https://api-staging.pestai.africa");
    expect(apiBaseUrl({})).toBe("http://127.0.0.1:8000");
    expect(
      apiBaseUrl({
        VERCEL_ENV: "development",
        API_BASE_URL: "http://localhost:9000",
      }),
    ).toBe("http://localhost:9000");
  });

  it("garde une dérogation explicite, pour un dépannage", () => {
    expect(
      apiBaseUrl({
        VERCEL_ENV: "preview",
        API_BASE_URL_OVERRIDE: "https://autre.exemple",
      }),
    ).toBe("https://autre.exemple");
  });
});
