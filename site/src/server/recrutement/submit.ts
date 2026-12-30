/**
 * Réception d'un test de recrutement : contrôle, notation, puis une ligne dans Google Sheets.
 * Variables d'environnement du site (Vercel), jamais dans le code :
 *   RECRUTEMENT_SHEET_URL   adresse /exec du script Google Apps Script
 *   RECRUTEMENT_SHEET_TOKEN jeton partagé avec ce script
 */
import { MCQ_STEPS, RECEIPTS_STEP, TEST_VERSION } from "@/content/recrutement/finance-test";
import { scoreAnswers } from "./finance-key";
import { brevoConfigured, sendThanksEmail } from "./email";

const MAX_BYTES = 64 * 1024;
const ROLE = "Finance & Operations Assistant";

type Payload = {
  candidate: Record<string, unknown>;
  answers: Record<string, unknown>;
  meta: Record<string, unknown>;
};

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const int = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : 0);

/** Une cellule qui commence par = + - @ serait lue comme une formule par Google Sheets. */
export function safeCell(value: string | number): string | number {
  if (typeof value === "number") return value;
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

export const HEADERS = [
  "Reçu le",
  "Version",
  "Nom",
  "E-mail",
  "Téléphone",
  "Formation",
  "Disponibilité",
  "Note finale (/20)",
  "Décision",
  "Note auto",
  "Sur",
  "QCM (/7)",
  "Budget (/5)",
  "Justificatifs (/6)",
  "Détail",
  "Cas d'organisation",
  "Note organisation (/4)",
  "Message de relance",
  "Note message (/4)",
  "Motivation",
  "Note motivation (/2)",
  "Durée (min)",
  "Sorties de page",
  "Copier-coller tentés",
  "Rechargements",
  "Questions hors délai",
  "Réponses brutes",
];

/** Lettre de colonne Google Sheets d'un en-tête (A, B, … Z, AA…). */
export function columnOf(header: string): string {
  let n = HEADERS.indexOf(header) + 1;
  if (n === 0) throw new Error(`Colonne inconnue : ${header}`);
  let out = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    out = String.fromCharCode(65 + r) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

/**
 * Note finale sur 20, calculée dans le tableau : note automatique ramenée sur 10,
 * plus les trois réponses écrites notées à la main (4 + 4 + 2). Formule écrite par
 * le serveur (jamais par le candidat) ; elle vise sa propre ligne grâce à ROW().
 */
export function finalScoreFormula(): string {
  const cell = (h: string) => `INDIRECT("${columnOf(h)}"&ROW())`;
  const manual = ["Note organisation (/4)", "Note message (/4)", "Note motivation (/2)"].map(cell);
  const auto = `${cell("Note auto")}/${cell("Sur")}*10`;
  return `=IF(COUNT(${manual.join(",")})<3,"À noter (auto "&TEXT(${auto},"0.0")&"/10)",ROUND(${auto}+${manual.join("+")},1))`;
}

export function validate(body: unknown): Payload | string {
  if (!body || typeof body !== "object") return "Réponse illisible.";
  const b = body as Record<string, unknown>;
  const candidate = (b["candidate"] ?? {}) as Record<string, unknown>;
  const answers = (b["answers"] ?? {}) as Record<string, unknown>;
  const meta = (b["meta"] ?? {}) as Record<string, unknown>;
  if (typeof candidate !== "object" || typeof answers !== "object" || typeof meta !== "object")
    return "Réponse illisible.";
  const name = str(candidate["name"], 120);
  const email = str(candidate["email"], 160);
  if (name.length < 3) return "Nom manquant.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Adresse e-mail invalide.";
  return { candidate, answers, meta };
}

export function buildRow(p: Payload, now = new Date()): (string | number)[] {
  const { candidate: c, answers: a, meta: m } = p;
  const score = scoreAnswers(a);
  const detail = Object.entries(score.detail)
    .map(([id, ok]) => `${id}${ok ? "✓" : "✗"}`)
    .join(" ");
  const kept: Record<string, string> = {};
  for (const id of [
    ...MCQ_STEPS.map((q) => q.id),
    "b1",
    "b2",
    "b3",
    "b4",
    "b5",
    ...RECEIPTS_STEP.items.map((i) => i.id),
  ])
    kept[id] = str(a[id], 40);
  const timeouts = Array.isArray(m["timeouts"])
    ? (m["timeouts"] as unknown[])
        .map((t) => str(t, 20))
        .filter(Boolean)
        .join(", ")
    : "";
  const values: Record<string, string | number> = {
    "Reçu le": now.toISOString(),
    Version: TEST_VERSION,
    Nom: str(c["name"], 120),
    "E-mail": str(c["email"], 160),
    Téléphone: str(c["phone"], 40),
    Formation: str(c["school"], 200),
    Disponibilité: str(c["availability"], 120),
    Décision: "",
    "Note auto": score.total,
    Sur: score.max,
    "QCM (/7)": score.mcq,
    "Budget (/5)": score.budget,
    "Justificatifs (/6)": score.receipts,
    Détail: detail,
    "Cas d'organisation": str(a["logistique"], 2000),
    "Note organisation (/4)": "",
    "Message de relance": str(a["email"], 2000),
    "Note message (/4)": "",
    Motivation: str(a["motivation"], 800),
    "Note motivation (/2)": "",
    "Durée (min)": Math.round(int(m["durationSec"]) / 6) / 10,
    "Sorties de page": int(m["blurCount"]),
    "Copier-coller tentés": int(m["pasteAttempts"]) + int(m["copyAttempts"]),
    Rechargements: int(m["reloads"]),
    "Questions hors délai": timeouts,
    "Réponses brutes": JSON.stringify(kept),
  };
  // Tout ce qui vient du candidat passe par safeCell ; seule la formule de note finale n'y passe pas.
  return HEADERS.map((h) =>
    h === "Note finale (/20)" ? finalScoreFormula() : safeCell(values[h] ?? ""),
  );
}

export async function submitTest(request: Request): Promise<Response> {
  const url = process.env["RECRUTEMENT_SHEET_URL"] ?? "";
  const token = process.env["RECRUTEMENT_SHEET_TOKEN"] ?? "";
  if (!url || !token)
    return Response.json({ detail: "L'envoi n'est pas encore configuré." }, { status: 503 });
  if (Number(request.headers.get("content-length") ?? "0") > MAX_BYTES)
    return Response.json({ detail: "Réponse trop volumineuse." }, { status: 413 });
  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BYTES)
      return Response.json({ detail: "Réponse trop volumineuse." }, { status: 413 });
    body = JSON.parse(text);
  } catch {
    return Response.json({ detail: "Réponse illisible." }, { status: 400 });
  }
  const checked = validate(body);
  if (typeof checked === "string") return Response.json({ detail: checked }, { status: 400 });
  const candidate = {
    name: str(checked.candidate["name"], 120),
    email: str(checked.candidate["email"], 160),
  };
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        token,
        sheet: ROLE,
        headers: HEADERS,
        row: buildRow(checked),
        // Sans Brevo, le script Google envoie lui-même l'e-mail de remerciement.
        ...(brevoConfigured() ? {} : { candidate }),
      }),
      redirect: "follow",
      signal: AbortSignal.timeout(20_000),
    });
    const out = (await res.json().catch(() => null)) as { ok?: boolean } | null;
    if (!res.ok || !out?.ok)
      return Response.json(
        { detail: "Enregistrement impossible pour le moment." },
        { status: 502 },
      );
  } catch {
    return Response.json({ detail: "Enregistrement impossible pour le moment." }, { status: 502 });
  }
  if (brevoConfigured()) await sendThanksEmail(candidate, ROLE);
  // Le candidat ne voit jamais sa note.
  return Response.json({ ok: true });
}
