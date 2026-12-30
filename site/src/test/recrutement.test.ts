import { afterEach, describe, expect, it, vi } from "vitest";
import { parseNumber, scoreAnswers } from "@/server/recrutement/finance-key";
import {
  buildRow,
  columnOf,
  finalScoreFormula,
  HEADERS,
  safeCell,
  submitTest,
  validate,
} from "@/server/recrutement/submit";
import { thanksEmail } from "@/server/recrutement/email";
import { MCQ_STEPS } from "@/content/recrutement/finance-test";

const PERFECT = {
  q1: "c",
  q2: "b",
  q3: "d",
  q4: "a",
  q5: "d",
  q6: "b",
  q7: "c",
  b1: "4 810",
  b2: "96,2 %",
  b3: "Transport",
  b4: "180",
  b5: "20",
  j1: "ok",
  j2: "complete",
  j3: "complete",
  j4: "refuse",
  j5: "refuse",
  j6: "ok",
};

describe("test de recrutement Finance & Opérations", () => {
  it("lit les nombres écrits de plusieurs façons", () => {
    expect(parseNumber("4 810")).toBe(4810);
    expect(parseNumber("96,2 %")).toBe(96.2);
    expect(parseNumber("180 $")).toBe(180);
    expect(parseNumber("beaucoup")).toBeNull();
  });

  it("donne la note maximale aux bonnes réponses", () => {
    const s = scoreAnswers(PERFECT);
    expect(s.max).toBe(18);
    expect(s.total).toBe(18);
  });

  it("ne donne aucun point sans réponse", () => {
    expect(scoreAnswers({}).total).toBe(0);
  });

  it("accepte un taux arrondi à l'unité", () => {
    expect(scoreAnswers({ ...PERFECT, b2: "96" }).total).toBe(18);
    expect(scoreAnswers({ ...PERFECT, b2: "95" }).total).toBe(17);
  });

  it("ne met jamais la même lettre pour toutes les bonnes réponses", () => {
    const letters = new Set(MCQ_STEPS.map((q) => PERFECT[q.id as keyof typeof PERFECT]));
    expect(letters.size).toBeGreaterThan(1);
  });

  it("empêche une réponse d'être lue comme une formule dans Google Sheets", () => {
    expect(safeCell('=HYPERLINK("x")')).toBe('\'=HYPERLINK("x")');
    expect(safeCell("+221 77")).toBe("'+221 77");
    expect(safeCell("Bonjour")).toBe("Bonjour");
  });

  it("refuse un envoi sans nom ni e-mail valide", () => {
    expect(validate({ candidate: { name: "A", email: "x" }, answers: {}, meta: {} })).toBeTypeOf(
      "string",
    );
  });

  it("construit une ligne de la même longueur que l'en-tête", () => {
    const p = validate({
      candidate: { name: "Awa Diop", email: "awa@example.com" },
      answers: { ...PERFECT, motivation: "=1+1" },
      meta: { durationSec: 1800, blurCount: 2, timeouts: ["q3"] },
    });
    expect(typeof p).not.toBe("string");
    const row = buildRow(p as Exclude<typeof p, string>, new Date("2027-01-10T10:00:00Z"));
    expect(row).toHaveLength(HEADERS.length);
    expect(row[HEADERS.indexOf("Note auto")]).toBe(18);
    expect(row[HEADERS.indexOf("Motivation")]).toBe("'=1+1");
    expect(row[HEADERS.indexOf("Durée (min)")]).toBe(30);
    expect(String(row[HEADERS.indexOf("Note finale (/20)")])).toMatch(/^=IF\(COUNT/);
    expect(row[HEADERS.indexOf("Note organisation (/4)")]).toBe("");
  });

  it("place la note finale sur les bonnes colonnes", () => {
    expect(columnOf("Reçu le")).toBe("A");
    expect(columnOf("Note auto")).toBe("J");
    const f = finalScoreFormula();
    for (const h of [
      "Note auto",
      "Sur",
      "Note organisation (/4)",
      "Note message (/4)",
      "Note motivation (/2)",
    ])
      expect(f).toContain(`"${columnOf(h)}"&ROW()`);
  });
});

describe("e-mail de remerciement (Brevo)", () => {
  const body = {
    candidate: { name: "Awa Diop", email: "awa@example.com" },
    answers: {},
    meta: {},
  };
  const req = () =>
    new Request("http://localhost/api/recrutement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("échappe le nom du candidat dans l'e-mail", () => {
    const m = thanksEmail("<b>Awa Diop", "Finance & Operations Assistant");
    expect(m.html).toContain("&lt;b&gt;Awa");
    expect(m.html).not.toContain("<b>Awa");
    expect(m.subject).toContain("PEST AI");
  });

  it("envoie l'e-mail par Brevo et pas par le script quand la clé existe", async () => {
    vi.stubEnv("RECRUTEMENT_SHEET_URL", "https://script.example/exec");
    vi.stubEnv("RECRUTEMENT_SHEET_TOKEN", "t");
    vi.stubEnv("BREVO_API_KEY", "cle");
    const calls: { url: string; body: Record<string, unknown> }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: RequestInit) => {
        calls.push({ url, body: JSON.parse(String(init.body)) });
        return Response.json({ ok: true });
      }),
    );
    const res = await submitTest(req());
    expect(res.status).toBe(200);
    expect(calls).toHaveLength(2);
    expect(calls[0]!.body["candidate"]).toBeUndefined();
    expect(calls[1]!.url).toContain("api.brevo.com");
    expect((calls[1]!.body["to"] as { email: string }[])[0]!.email).toBe("awa@example.com");
  });

  it("laisse le script envoyer l'e-mail sans clé Brevo", async () => {
    vi.stubEnv("RECRUTEMENT_SHEET_URL", "https://script.example/exec");
    vi.stubEnv("RECRUTEMENT_SHEET_TOKEN", "t");
    vi.stubEnv("BREVO_API_KEY", "");
    const calls: Record<string, unknown>[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init: RequestInit) => {
        calls.push(JSON.parse(String(init.body)));
        return Response.json({ ok: true });
      }),
    );
    expect((await submitTest(req())).status).toBe(200);
    expect(calls).toHaveLength(1);
    expect(calls[0]!["candidate"]).toEqual({ name: "Awa Diop", email: "awa@example.com" });
  });

  it("garde la réponse enregistrée même si Brevo échoue", async () => {
    vi.stubEnv("RECRUTEMENT_SHEET_URL", "https://script.example/exec");
    vi.stubEnv("RECRUTEMENT_SHEET_TOKEN", "t");
    vi.stubEnv("BREVO_API_KEY", "cle");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.includes("brevo") ? new Response("{}", { status: 401 }) : Response.json({ ok: true }),
      ),
    );
    expect((await submitTest(req())).status).toBe(200);
  });
});
