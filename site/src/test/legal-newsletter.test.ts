import { afterEach, describe, expect, it, vi } from "vitest";
import { COMPANY, COMPANY_FACTS, MENTIONS, PRIVACY, TERMS, TODO } from "@/content/legal";
import { subscribe } from "@/server/newsletter";

const ALL = JSON.stringify([MENTIONS, PRIVACY, TERMS, COMPANY_FACTS]);

describe("pages légales", () => {
  it("nomment le directeur de la publication et la durée de conservation", () => {
    expect(COMPANY.director).toBe("Thierno Bocar DIENG");
    expect(ALL).toContain("Thierno Bocar DIENG");
    expect(ALL).toContain("un an");
    expect(ALL).not.toContain(TODO);
  });

  it("ne citent aucun prestataire ni autre entreprise", () => {
    for (const name of [
      "Vercel",
      "Render",
      "Esri",
      "CARTO",
      "Maxar",
      "OpenStreetMap",
      "Brevo",
      "Google",
      "États-Unis",
      "Urbanist",
      "Gyre",
    ])
      expect(ALL).not.toContain(name);
  });
});

describe("lettre d'information", () => {
  const post = (body: unknown) =>
    new Request("http://localhost/api/newsletter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("répond « pas encore disponible » sans configuration", async () => {
    vi.stubEnv("BREVO_API_KEY", "");
    expect((await subscribe(post({ email: "a@b.sn", consent: true }))).status).toBe(503);
  });

  it("ajoute le contact à la liste Brevo", async () => {
    vi.stubEnv("BREVO_API_KEY", "cle");
    vi.stubEnv("BREVO_NEWSLETTER_LIST_ID", "7");
    const fetchMock = vi.fn(async () => new Response(null, { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await subscribe(post({ email: " Awa@Example.com ", consent: true }));
    expect(res.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.brevo.com/v3/contacts");
    expect(JSON.parse(String(init.body))).toEqual({
      email: "awa@example.com",
      listIds: [7],
      updateEnabled: true,
    });
  });

  it("refuse sans consentement ou avec une adresse invalide", async () => {
    vi.stubEnv("BREVO_API_KEY", "cle");
    vi.stubEnv("BREVO_NEWSLETTER_LIST_ID", "7");
    vi.stubGlobal("fetch", vi.fn());
    expect((await subscribe(post({ email: "a@b.sn", consent: false }))).status).toBe(400);
    expect((await subscribe(post({ email: "pas-une-adresse", consent: true }))).status).toBe(400);
  });

  it("ignore les robots sans appeler Brevo", async () => {
    vi.stubEnv("BREVO_API_KEY", "cle");
    vi.stubEnv("BREVO_NEWSLETTER_LIST_ID", "7");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const res = await subscribe(post({ email: "a@b.sn", consent: true, website: "spam.example" }));
    expect(res.status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
