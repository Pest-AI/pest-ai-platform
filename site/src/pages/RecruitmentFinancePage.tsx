import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Clock, EyeOff, Lock, Timer } from "lucide-react";
import mark from "@/assets/pestai-mark.png";
import {
  BUDGET_STEP,
  BUDGET_TABLE,
  MCQ_STEPS,
  OPEN_STEPS,
  RECEIPTS_STEP,
  TEST_VERSION,
  TOTAL_MINUTES,
  type TestStep,
} from "@/content/recrutement/finance-test";

/* Test de recrutement du poste Finance & Operations Assistant (page cachée, non référencée). */

const STORAGE_KEY = `pestai-recrutement-${TEST_VERSION}`;

type Candidate = {
  name: string;
  email: string;
  phone: string;
  school: string;
  availability: string;
};
type Meta = {
  startedAt: number;
  blurCount: number;
  pasteAttempts: number;
  copyAttempts: number;
  reloads: number;
  timeouts: string[];
};
type Saved = {
  phase: "test" | "sending" | "done";
  candidate: Candidate;
  stepOrder: string[];
  choiceOrder: Record<string, string[]>;
  index: number;
  deadline: number;
  answers: Record<string, string>;
  meta: Meta;
  finishedAt?: number;
};

const ALL_STEPS: Record<string, TestStep> = Object.fromEntries(
  [...MCQ_STEPS, BUDGET_STEP, RECEIPTS_STEP, ...OPEN_STEPS].map((s) => [s.id, s]),
);

function shuffle<T>(list: readonly T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function load(): Saved | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Saved) : null;
  } catch {
    return null;
  }
}

function save(s: Saved) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    /* stockage indisponible : le test continue en mémoire */
  }
}

const EMPTY: Candidate = { name: "", email: "", phone: "", school: "", availability: "" };

export function RecruitmentFinancePage() {
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<Saved | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [warning, setWarning] = useState(false);
  const [sendError, setSendError] = useState("");
  const lastBlur = useRef(0);

  const update = useCallback((fn: (s: Saved) => Saved) => {
    setState((prev) => {
      if (!prev) return prev;
      const next = fn(prev);
      save(next);
      return next;
    });
  }, []);

  // Reprise après un rechargement : le chronomètre continue, le rechargement est noté.
  const loaded = useRef(false);
  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    const saved = load();
    if (saved && saved.phase === "test") {
      saved.meta.reloads += 1;
      save(saved);
    }
    setNow(Date.now());
    setState(saved);
    setReady(true);
  }, []);

  const step =
    state && state.phase === "test" ? ALL_STEPS[state.stepOrder[state.index]!] : undefined;
  const remaining = state && state.phase === "test" ? Math.max(0, state.deadline - now) : 0;

  const advance = useCallback(
    (timedOut: boolean) => {
      update((s) => {
        const id = s.stepOrder[s.index]!;
        const meta = timedOut ? { ...s.meta, timeouts: [...s.meta.timeouts, id] } : s.meta;
        const index = s.index + 1;
        if (index >= s.stepOrder.length)
          return { ...s, meta, phase: "sending", finishedAt: Date.now() };
        const next = ALL_STEPS[s.stepOrder[index]!]!;
        return { ...s, meta, index, deadline: Date.now() + next.seconds * 1000 };
      });
      setNow(Date.now());
      window.scrollTo({ top: 0 });
    },
    [update],
  );

  // Chronomètre de la question en cours.
  useEffect(() => {
    if (state?.phase !== "test") return;
    const t = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(t);
  }, [state?.phase]);

  useEffect(() => {
    if (state?.phase === "test" && remaining <= 0 && now >= state.deadline) advance(true);
  }, [remaining, now, state, advance]);

  // Sorties de la page : notées, jamais bloquées.
  useEffect(() => {
    if (state?.phase !== "test") return;
    const noteExit = () => {
      if (Date.now() - lastBlur.current < 1500) return;
      lastBlur.current = Date.now();
      update((s) => ({ ...s, meta: { ...s.meta, blurCount: s.meta.blurCount + 1 } }));
      setWarning(true);
    };
    const onVisibility = () => document.visibilityState === "hidden" && noteExit();
    window.addEventListener("blur", noteExit);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("blur", noteExit);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [state?.phase, update]);

  // Envoi des réponses à la fin du test.
  const send = useCallback(async (s: Saved) => {
    setSendError("");
    const payload = {
      candidate: s.candidate,
      answers: s.answers,
      meta: {
        ...s.meta,
        durationSec: Math.round(((s.finishedAt ?? Date.now()) - s.meta.startedAt) / 1000),
      },
    };
    try {
      const res = await fetch("/api/recrutement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(String(res.status));
      const done: Saved = { ...s, phase: "done" };
      save(done);
      setState(done);
    } catch {
      setSendError(
        "L'envoi n'a pas abouti. Vérifie ta connexion puis réessaie : tes réponses sont gardées.",
      );
    }
  }, []);

  useEffect(() => {
    if (state?.phase === "sending") void send(state);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.phase]);

  const start = (candidate: Candidate) => {
    const stepOrder = [
      ...shuffle(MCQ_STEPS.map((q) => q.id)),
      BUDGET_STEP.id,
      RECEIPTS_STEP.id,
      ...OPEN_STEPS.map((q) => q.id),
    ];
    const choiceOrder = Object.fromEntries(
      MCQ_STEPS.map((q) => [q.id, shuffle(q.choices.map((c) => c.id))]),
    );
    const first = ALL_STEPS[stepOrder[0]!]!;
    const s: Saved = {
      phase: "test",
      candidate,
      stepOrder,
      choiceOrder,
      index: 0,
      deadline: Date.now() + first.seconds * 1000,
      answers: {},
      meta: {
        startedAt: Date.now(),
        blurCount: 0,
        pasteAttempts: 0,
        copyAttempts: 0,
        reloads: 0,
        timeouts: [],
      },
    };
    save(s);
    setNow(Date.now());
    setState(s);
    window.scrollTo({ top: 0 });
  };

  const setAnswer = (id: string, value: string) =>
    update((s) => ({ ...s, answers: { ...s.answers, [id]: value } }));

  const block = (kind: "copy" | "paste") => (e: { preventDefault: () => void }) => {
    e.preventDefault();
    update((s) => ({
      ...s,
      meta: {
        ...s.meta,
        [kind === "copy" ? "copyAttempts" : "pasteAttempts"]:
          s.meta[kind === "copy" ? "copyAttempts" : "pasteAttempts"] + 1,
      },
    }));
  };

  return (
    <main className="min-h-screen bg-mist">
      <header className="bg-forest-deep text-on-dark">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-5">
          <div className="flex items-center gap-2.5">
            <img src={mark} alt="" width={32} height={32} className="h-8 w-8" />
            <span className="font-display text-lg font-extrabold tracking-tight">
              PEST <span className="text-sun">AI</span>
            </span>
          </div>
          <span className="text-sm text-on-dark-soft">Finance & Operations Assistant</span>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 py-8 md:py-12">
        {!ready ? null : !state ? (
          <Intro onStart={start} />
        ) : state.phase === "done" ? (
          <Card>
            <CheckCircle2 className="h-10 w-10 text-leaf" />
            <h1 className="mt-4 text-3xl">Merci, {state.candidate.name.split(" ")[0]} !</h1>
            <p className="mt-3 text-lg leading-relaxed text-ink-soft">
              Tes réponses ont bien été envoyées, et un e-mail de confirmation part vers{" "}
              <span className="font-medium text-ink">{state.candidate.email}</span>. Merci pour le
              temps que tu nous as consacré : notre équipe étudie chaque test avec attention et
              revient vers toi dans les prochains jours.
            </p>
            <div className="mt-8 rounded-2xl bg-forest-deep p-6 text-on-dark">
              <p className="text-sm font-semibold text-sun">En attendant</p>
              <p className="mt-2 text-lg leading-relaxed">
                Découvre ce que nous construisons : PEST AI donne à chaque parcelle une identité
                numérique pour protéger les récoltes et rendre les producteurs finançables.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <a
                  href="/"
                  className="inline-flex items-center justify-center rounded-full bg-sun px-5 py-2.5 font-semibold text-forest-deep transition hover:brightness-95"
                >
                  Visiter pestai.africa
                </a>
                <a
                  href="/about"
                  className="inline-flex items-center justify-center rounded-full border border-on-dark/30 px-5 py-2.5 font-semibold text-on-dark transition hover:border-sun hover:text-sun"
                >
                  Qui sommes-nous
                </a>
                <a
                  href="/produit"
                  className="inline-flex items-center justify-center rounded-full border border-on-dark/30 px-5 py-2.5 font-semibold text-on-dark transition hover:border-sun hover:text-sun"
                >
                  Notre plateforme
                </a>
              </div>
            </div>
          </Card>
        ) : state.phase === "sending" ? (
          <Card>
            <h1 className="text-2xl">Envoi de tes réponses…</h1>
            {sendError ? (
              <>
                <p className="mt-3 text-ink-soft">{sendError}</p>
                <button type="button" className={btn} onClick={() => void send(state)}>
                  Réessayer l'envoi
                </button>
              </>
            ) : (
              <p className="mt-3 text-ink-soft">Ne ferme pas cette page.</p>
            )}
          </Card>
        ) : step ? (
          <div
            className="select-none"
            onCopy={block("copy")}
            onCut={block("copy")}
            onPaste={block("paste")}
            onContextMenu={(e) => e.preventDefault()}
            onDragStart={(e) => e.preventDefault()}
            onDrop={(e) => e.preventDefault()}
          >
            <Progress
              index={state.index}
              total={state.stepOrder.length}
              remaining={remaining}
              seconds={step.seconds}
            />
            {warning ? (
              <p className="mt-4 flex items-start gap-2 rounded-2xl bg-sun/15 px-4 py-3 text-sm text-ink">
                <EyeOff className="mt-0.5 h-4 w-4 shrink-0" />
                Tu as quitté la page du test. C'est noté ; reste sur cette page jusqu'à la fin.
                <button
                  type="button"
                  className="ml-auto font-semibold"
                  onClick={() => setWarning(false)}
                >
                  OK
                </button>
              </p>
            ) : null}
            <Card className="mt-4">
              <StepView step={step} state={state} setAnswer={setAnswer} />
              <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-ink-soft">
                  Une fois validée, tu ne peux plus revenir sur cette question.
                </p>
                <button type="button" className={btn} onClick={() => advance(false)}>
                  {state.index + 1 === state.stepOrder.length
                    ? "Terminer et envoyer"
                    : "Valider et continuer"}
                </button>
              </div>
            </Card>
          </div>
        ) : null}
      </div>
    </main>
  );
}

const btn =
  "mt-4 inline-flex items-center justify-center rounded-full bg-forest px-6 py-3 font-semibold text-on-dark transition hover:bg-forest-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sun disabled:opacity-40 sm:mt-0";
const field =
  "mt-1.5 w-full rounded-xl border border-border bg-paper px-4 py-3 text-base text-ink outline-none focus:border-leaf focus:ring-2 focus:ring-leaf/30";

function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={`rounded-[1.75rem] border border-border bg-paper p-6 shadow-sm sm:p-9 ${className}`}
    >
      {children}
    </section>
  );
}

function Progress({
  index,
  total,
  remaining,
  seconds,
}: {
  index: number;
  total: number;
  remaining: number;
  seconds: number;
}) {
  const secs = Math.ceil(remaining / 1000);
  const low = secs <= 15;
  return (
    <div className="flex items-center gap-4">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-border" aria-hidden>
        <div
          className="h-full rounded-full bg-leaf transition-all"
          style={{ width: `${(index / total) * 100}%` }}
        />
      </div>
      <span className="text-sm text-ink-soft">
        {index + 1} / {total}
      </span>
      <span
        className={`inline-flex min-w-[5.5rem] items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold tabular-nums ${low ? "bg-destructive text-white" : "bg-forest text-on-dark"}`}
        role="timer"
        aria-label={`Temps restant : ${secs} secondes sur ${seconds}`}
      >
        <Timer className="h-4 w-4" />
        {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")}
      </span>
    </div>
  );
}

function StepView({
  step,
  state,
  setAnswer,
}: {
  step: TestStep;
  state: Saved;
  setAnswer: (id: string, v: string) => void;
}) {
  const a = state.answers;
  if (step.kind === "mcq") {
    const choices = (state.choiceOrder[step.id] ?? step.choices.map((c) => c.id)).map((id) =>
      step.choices.find((c) => c.id === id)!,
    );
    return (
      <fieldset>
        <legend className="text-xl leading-snug font-semibold text-ink">{step.prompt}</legend>
        <div className="mt-5 grid gap-3">
          {choices.map((c) => (
            <label
              key={c.id}
              className={`flex cursor-pointer items-start gap-3 rounded-2xl border px-4 py-3.5 transition ${a[step.id] === c.id ? "border-leaf bg-leaf/10" : "border-border hover:border-leaf/60"}`}
            >
              <input
                type="radio"
                name={step.id}
                className="mt-1 accent-[var(--leaf)]"
                checked={a[step.id] === c.id}
                onChange={() => setAnswer(step.id, c.id)}
              />
              <span className="text-base text-ink">{c.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
    );
  }
  if (step.kind === "budget") {
    return (
      <div>
        <h2 className="text-xl font-semibold text-ink">Un petit budget à analyser</h2>
        <p className="mt-2 text-ink-soft">{step.intro}</p>
        <div className="mt-5 overflow-x-auto rounded-2xl border border-border">
          <table className="w-full text-left text-sm">
            <caption className="bg-mist px-4 py-2.5 text-left font-semibold text-ink">
              {BUDGET_TABLE.title}
            </caption>
            <thead>
              <tr className="border-b border-border text-ink-soft">
                <th className="px-4 py-2.5 font-medium">Ligne</th>
                <th className="px-4 py-2.5 text-right font-medium">Budget</th>
                <th className="px-4 py-2.5 text-right font-medium">Dépensé</th>
              </tr>
            </thead>
            <tbody>
              {BUDGET_TABLE.rows.map((r) => (
                <tr key={r.line} className="border-b border-border last:border-0">
                  <td className="px-4 py-2.5 text-ink">{r.line}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {r.budget.toLocaleString("fr-FR")}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {r.spent.toLocaleString("fr-FR")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-6 grid gap-4">
          {step.questions.map((q) => (
            <label key={q.id} className="block">
              <span className="text-base font-medium text-ink">{q.label}</span>
              {q.type === "line" ? (
                <select
                  className={field}
                  value={a[q.id] ?? ""}
                  onChange={(e) => setAnswer(q.id, e.target.value)}
                >
                  <option value="">Choisir…</option>
                  {BUDGET_TABLE.rows.map((r) => (
                    <option key={r.line} value={r.line}>
                      {r.line}
                    </option>
                  ))}
                  <option value="Aucune">Aucune</option>
                </select>
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    className={field}
                    inputMode="decimal"
                    autoComplete="off"
                    value={a[q.id] ?? ""}
                    onChange={(e) => setAnswer(q.id, e.target.value.slice(0, 20))}
                  />
                  <span className="mt-1.5 text-ink-soft">{q.unit}</span>
                </div>
              )}
            </label>
          ))}
        </div>
      </div>
    );
  }
  if (step.kind === "receipts") {
    return (
      <div>
        <h2 className="text-xl font-semibold text-ink">Des pièces justificatives</h2>
        <p className="mt-2 text-ink-soft">{step.intro}</p>
        <ol className="mt-5 grid gap-4">
          {step.items.map((it, n) => (
            <li key={it.id} className="rounded-2xl border border-border p-4">
              <p className="text-base text-ink">
                <span className="font-semibold">{n + 1}.</span> {it.label}
              </p>
              <div
                className="mt-3 flex flex-wrap gap-2"
                role="radiogroup"
                aria-label={`Dépense ${n + 1}`}
              >
                {step.verdicts.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    role="radio"
                    aria-checked={a[it.id] === v.id}
                    onClick={() => setAnswer(it.id, v.id)}
                    className={`rounded-full border px-4 py-2 text-sm font-medium transition ${a[it.id] === v.id ? "border-forest bg-forest text-on-dark" : "border-border text-ink hover:border-forest"}`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ol>
      </div>
    );
  }
  return (
    <div>
      <h2 className="text-xl font-semibold text-ink">{step.title}</h2>
      <p className="mt-3 text-base leading-relaxed text-ink">{step.prompt}</p>
      <textarea
        className={`${field} mt-4 min-h-[12rem] select-text`}
        value={a[step.id] ?? ""}
        maxLength={step.maxLength}
        spellCheck
        onChange={(e) => setAnswer(step.id, e.target.value)}
      />
      <p className="mt-2 text-sm text-ink-soft">
        {step.hint} Le collage est désactivé : écris ta réponse toi-même.
      </p>
    </div>
  );
}

function Intro({ onStart }: { onStart: (c: Candidate) => void }) {
  const [c, setC] = useState<Candidate>(EMPTY);
  const [agree, setAgree] = useState(false);
  const valid = useMemo(
    () => c.name.trim().length >= 3 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim()) && agree,
    [c, agree],
  );
  const set = (k: keyof Candidate) => (e: { target: { value: string } }) =>
    setC({ ...c, [k]: e.target.value });
  return (
    <>
      <Card>
        <p className="text-sm font-semibold text-leaf">Recrutement</p>
        <h1 className="mt-2 text-3xl leading-tight md:text-4xl">
          Test du poste Finance & Operations Assistant
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-ink-soft">
          Merci de ton intérêt pour PEST AI. Ce test court nous aide à découvrir ta façon de
          travailler avant un entretien : des calculs simples, un petit budget, des pièces
          justificatives et deux situations concrètes.
        </p>
        <ul className="mt-6 grid gap-3 text-base text-ink">
          <li className="flex gap-3">
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-leaf" />
            Environ {TOTAL_MINUTES} minutes, en une seule fois. Chaque question a son propre
            chronomètre : quand le temps est écoulé, on passe à la suivante.
          </li>
          <li className="flex gap-3">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-leaf" />
            On ne revient pas en arrière, et le copier-coller est désactivé.
          </li>
          <li className="flex gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-leaf" />
            Reste sur cette page : chaque sortie (autre onglet, autre application) est notée. Une
            calculatrice est permise, rien d'autre.
          </li>
        </ul>
      </Card>
      <Card className="mt-5">
        <h2 className="text-xl font-semibold text-ink">Tes coordonnées</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="text-sm font-medium text-ink">Nom et prénom *</span>
            <input className={field} autoComplete="name" value={c.name} onChange={set("name")} />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-ink">E-mail *</span>
            <input
              className={field}
              type="email"
              autoComplete="email"
              value={c.email}
              onChange={set("email")}
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-ink">Téléphone</span>
            <input
              className={field}
              type="tel"
              autoComplete="tel"
              value={c.phone}
              onChange={set("phone")}
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="text-sm font-medium text-ink">Formation (école, filière, niveau)</span>
            <input className={field} value={c.school} onChange={set("school")} />
          </label>
          <label className="block sm:col-span-2">
            <span className="text-sm font-medium text-ink">
              À partir de quand es-tu disponible ?
            </span>
            <input className={field} value={c.availability} onChange={set("availability")} />
          </label>
        </div>
        <label className="mt-5 flex cursor-pointer items-start gap-3 text-base text-ink">
          <input
            type="checkbox"
            className="mt-1 h-4 w-4 accent-[var(--leaf)]"
            checked={agree}
            onChange={(e) => setAgree(e.target.checked)}
          />
          J'ai lu les règles, je suis prêt à faire le test maintenant, et j'accepte que PEST AI
          conserve mes réponses pour ce recrutement.
        </label>
        <button
          type="button"
          className={`${btn} mt-6 w-full sm:mt-6 sm:w-auto`}
          disabled={!valid}
          onClick={() => onStart({ ...c, name: c.name.trim(), email: c.email.trim() })}
        >
          Commencer le test
        </button>
      </Card>
    </>
  );
}
