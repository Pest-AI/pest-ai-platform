/**
 * Corrigé et notation du test « Finance & Operations Assistant ».
 * Côté serveur uniquement : n'importer ce fichier que depuis une route /api.
 */
import { BUDGET_TABLE, MCQ_STEPS, RECEIPTS_STEP } from "@/content/recrutement/finance-test";

const MCQ_KEY: Record<string, string> = {
  q1: "c",
  q2: "b",
  q3: "d",
  q4: "a",
  q5: "d",
  q6: "b",
  q7: "c",
};

const RECEIPTS_KEY: Record<string, string> = {
  j1: "ok",
  j2: "complete",
  j3: "complete",
  j4: "refuse",
  j5: "refuse",
  j6: "ok",
};

const total = BUDGET_TABLE.rows.reduce((s, r) => s + r.spent, 0); // 4 810
const budget = BUDGET_TABLE.rows.reduce((s, r) => s + r.budget, 0); // 5 000
const over = BUDGET_TABLE.rows.find((r) => r.spent > r.budget)!; // Transport

/** Réponse attendue et tolérance pour chaque question chiffrée. */
const BUDGET_KEY: Record<string, { value: number; tolerance: number }> = {
  b1: { value: total, tolerance: 0 },
  b2: { value: (total / budget) * 100, tolerance: 0.6 },
  b4: { value: over.spent - over.budget, tolerance: 0 },
  b5: { value: ((over.spent - over.budget) / over.budget) * 100, tolerance: 0.6 },
};

/** « 4 810 », « 4810 $ », « 96,2 % » → nombre ; sinon null. */
export function parseNumber(raw: unknown): number | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw
    .replace(/[\s\u00a0\u202f]/g, "")
    .replace(/[$%€]|fcfa|usd/gi, "")
    .replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  return Number(cleaned);
}

export type Score = {
  mcq: number;
  budget: number;
  receipts: number;
  total: number;
  max: number;
  detail: Record<string, boolean>;
};

export function scoreAnswers(answers: Record<string, unknown>): Score {
  const detail: Record<string, boolean> = {};
  for (const [id, good] of Object.entries(MCQ_KEY)) detail[id] = answers[id] === good;
  for (const [id, k] of Object.entries(BUDGET_KEY)) {
    const n = parseNumber(answers[id]);
    detail[id] = n !== null && Math.abs(n - k.value) <= k.tolerance;
  }
  detail["b3"] = answers["b3"] === over.line;
  for (const [id, good] of Object.entries(RECEIPTS_KEY)) detail[id] = answers[id] === good;

  const count = (prefix: string) =>
    Object.entries(detail).filter(([id, ok]) => id.startsWith(prefix) && ok).length;
  const mcq = count("q");
  const budgetPts = count("b");
  const receipts = count("j");
  const max = MCQ_STEPS.length + 5 + RECEIPTS_STEP.items.length;
  return { mcq, budget: budgetPts, receipts, total: mcq + budgetPts + receipts, max, detail };
}
