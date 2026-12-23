"use client";

import { Check, CircleCheck, KeyRound, Search } from "lucide-react";
import Link from "next/link";
import { useActionState, useMemo, useRef, useState } from "react";

import { IndicatorPicker } from "@/components/indicator-picker";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { CatalogueIndicator } from "@/lib/monitoring";
import { cn } from "@/lib/utils";

import { PersonPicker } from "../ouvrir/person-picker";
import { type OpenState, openProgram } from "./actions";

type Org = { id: string; name: string; type: string };

const STEPS = [
  { key: "porteuse", label: "Porteuse" },
  { key: "programme", label: "Programme" },
  { key: "cooperatives", label: "Coopératives" },
  { key: "cadre", label: "Cadre de résultats" },
  { key: "gestionnaire", label: "Gestionnaire" },
  { key: "recapitulatif", label: "Récapitulatif" },
] as const;

const FIELD =
  "mt-1.5 h-11 w-full rounded-xl border border-line-strong bg-canvas px-3 text-[14px] focus:border-brand-600 focus:outline-none";

/**
 * Assistant « Ouvrir un programme » : toutes les étapes sont dans un seul formulaire (les étapes
 * cachées gardent leurs champs) ; l'envoi final crée tout d'un coup côté API.
 */
export function ProgramWizard({
  carriers,
  cooperatives,
  initialCarrier,
  catalogue,
  crops,
}: {
  carriers: Org[];
  cooperatives: Org[];
  initialCarrier: string;
  catalogue: CatalogueIndicator[];
  crops: { code: string; name_fr: string }[];
}) {
  const [state, action, pending] = useActionState<OpenState, FormData>(
    openProgram,
    {
      status: "idle",
    },
  );
  const form = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState(initialCarrier ? 1 : 0);
  const [carrier, setCarrier] = useState(initialCarrier);
  const [chosen, setChosen] = useState<string[]>([]);
  const [indicators, setIndicators] = useState<string[]>([]);
  const [filter, setFilter] = useState("");
  const [withManager, setWithManager] = useState(true);
  const [problem, setProblem] = useState("");
  const [summary, setSummary] = useState<Record<string, string>>({});

  const shown = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return q
      ? cooperatives.filter((c) => c.name.toLowerCase().includes(q))
      : cooperatives;
  }, [filter, cooperatives]);

  if (state.status === "done") return <Done state={state} />;

  const read = () =>
    Object.fromEntries(new FormData(form.current ?? undefined)) as Record<
      string,
      string
    >;

  /** Contrôle de l'étape avant d'avancer ; le serveur revérifie tout. */
  const check = (i: number): string => {
    const v = read();
    if (i === 0 && !carrier)
      return "Choisissez l'organisation qui porte le programme.";
    if (i === 1) {
      if (!v.name?.trim()) return "Donnez le nom du programme.";
      if (!v.start_date) return "Indiquez la date de début.";
      if (v.end_date && v.end_date < v.start_date)
        return "La date de fin précède la date de début.";
    }
    if (i === 4 && withManager) {
      if (!v.phone_number?.trim())
        return "Choisissez le gestionnaire, ou passez cette étape.";
      if (!v.email?.trim())
        return "Indiquez l'e-mail du gestionnaire : l'invitation part par e-mail.";
    }
    return "";
  };
  const go = (to: number) => {
    if (to > step) {
      for (let i = step; i < to; i++) {
        const p = check(i);
        if (p) {
          setProblem(p);
          return;
        }
      }
    }
    setProblem("");
    setSummary(read());
    setStep(to);
  };

  const carrierName = carriers.find((c) => c.id === carrier)?.name ?? "";
  const chosenNames = cooperatives
    .filter((c) => chosen.includes(c.id))
    .map((c) => c.name);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
      <nav
        aria-label="Étapes"
        className="min-w-0 lg:sticky lg:top-4 lg:self-start"
      >
        <ol className="flex gap-2 overflow-x-auto lg:flex-col">
          {STEPS.map((s, i) => (
            <li key={s.key}>
              <button
                type="button"
                onClick={() => go(i)}
                aria-current={i === step ? "step" : undefined}
                className={cn(
                  "flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left",
                  i === step ? "bg-canvas shadow-card" : "hover:bg-surface",
                )}
              >
                <span
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-full text-[12px] font-bold",
                    i === step
                      ? "bg-forest text-white"
                      : i < step
                        ? "bg-brand-100 text-forest"
                        : "bg-subtle text-muted",
                  )}
                >
                  {i < step ? (
                    <Check className="size-3.5" aria-hidden />
                  ) : (
                    i + 1
                  )}
                </span>
                <span
                  className={cn(
                    "text-[14px] whitespace-nowrap",
                    i === step ? "font-bold" : "font-semibold text-muted",
                  )}
                >
                  {s.label}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <form ref={form} action={action} className="min-w-0">
        <input type="hidden" name="organization" value={carrier} />
        {chosen.map((id) => (
          <input key={id} type="hidden" name="cooperative" value={id} />
        ))}

        <Card className="rounded-2xl p-5 sm:p-7">
          <p className="text-[13px] font-semibold text-muted">
            Étape {step + 1} sur {STEPS.length}
          </p>

          {/* 1. Porteuse */}
          <section hidden={step !== 0}>
            <h2 className="mt-1 text-[20px]">Qui porte le programme ?</h2>
            <p className="mt-1 text-[14px] text-muted">
              Une ONG, un bailleur, une institution ou une agence publique déjà
              inscrite. Elle ne voit que des chiffres agrégés sur les
              coopératives.
            </p>
            {carriers.length ? (
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {carriers.map((c) => (
                  <label
                    key={c.id}
                    className="cursor-pointer rounded-2xl border border-line-strong p-3 has-checked:border-forest has-checked:bg-brand-50"
                  >
                    <span className="flex items-center gap-2 font-semibold">
                      <input
                        type="radio"
                        name="carrier_choice"
                        checked={carrier === c.id}
                        onChange={() => setCarrier(c.id)}
                        className="size-4 accent-forest"
                      />
                      {c.name}
                    </span>
                    <span className="mt-0.5 block pl-6 text-[12.5px] text-muted">
                      {c.type}
                    </span>
                  </label>
                ))}
              </div>
            ) : (
              <p className="mt-4 rounded-xl bg-surface px-4 py-3 text-[14px]">
                Aucune ONG ni aucun bailleur actif pour l&apos;instant.
              </p>
            )}
            <p className="mt-4 text-[14px]">
              La porteuse n&apos;est pas encore inscrite ?{" "}
              <Link
                href="/admin/organisations/ouvrir"
                className="font-bold text-forest hover:underline"
              >
                Ouvrir une organisation
              </Link>{" "}
              (type ONG ou bailleur), puis revenez ici.
            </p>
          </section>

          {/* 2. Programme */}
          <section hidden={step !== 1}>
            <h2 className="mt-1 text-[20px]">Le programme</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="text-[13px] font-semibold">Nom</span>
                <input
                  name="name"
                  maxLength={150}
                  placeholder="Riz résilient Vallée 2027"
                  className={FIELD}
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-[13px] font-semibold">
                  Zone{" "}
                  <span className="font-normal text-muted">(facultatif)</span>
                </span>
                <input
                  name="zone"
                  maxLength={200}
                  placeholder="Département de Podor"
                  className={FIELD}
                />
              </label>
              <label className="block">
                <span className="text-[13px] font-semibold">Début</span>
                <input name="start_date" type="date" className={FIELD} />
              </label>
              <label className="block">
                <span className="text-[13px] font-semibold">
                  Fin{" "}
                  <span className="font-normal text-muted">(facultatif)</span>
                </span>
                <input name="end_date" type="date" className={FIELD} />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-[13px] font-semibold">
                  Description{" "}
                  <span className="font-normal text-muted">(facultatif)</span>
                </span>
                <textarea
                  name="description"
                  rows={3}
                  maxLength={2000}
                  placeholder="Objectif, financement, ce que suit la porteuse."
                  className="mt-1.5 w-full rounded-xl border border-line-strong bg-canvas px-3 py-2.5 text-[14px] focus:border-brand-600 focus:outline-none"
                />
              </label>
            </div>
          </section>

          {/* 3. Coopératives */}
          <section hidden={step !== 2}>
            <h2 className="mt-1 text-[20px]">Les coopératives inscrites</h2>
            <p className="mt-1 text-[14px] text-muted">
              Facultatif : on peut en inscrire plus tard depuis la fiche de la
              porteuse. Chaque inscription commence en partage agrégé ; seule la
              coopérative peut autoriser le détail.
            </p>
            <label className="relative mt-4 block">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
                aria-hidden
              />
              <input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Chercher une coopérative"
                aria-label="Chercher une coopérative"
                className="h-11 w-full rounded-xl border border-line-strong bg-canvas pr-3 pl-9 text-[14px] focus:border-brand-600 focus:outline-none"
              />
            </label>
            <p className="mt-2 text-[13px] text-muted">
              {chosen.length} sélectionnée(s)
            </p>
            <div className="mt-2 max-h-[420px] divide-y divide-line overflow-y-auto rounded-2xl border border-line">
              {shown.length ? (
                shown.map((c) => (
                  <label
                    key={c.id}
                    className="flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-surface"
                  >
                    <input
                      type="checkbox"
                      checked={chosen.includes(c.id)}
                      onChange={(e) =>
                        setChosen((all) =>
                          e.target.checked
                            ? [...all, c.id]
                            : all.filter((x) => x !== c.id),
                        )
                      }
                      className="size-4 accent-forest"
                    />
                    <span className="font-semibold">{c.name}</span>
                    <span className="text-[12.5px] text-muted">{c.type}</span>
                  </label>
                ))
              ) : (
                <p className="px-4 py-6 text-center text-[14px] text-muted">
                  Aucune coopérative active ne correspond.
                </p>
              )}
            </div>
          </section>

          {/* 4. Cadre de résultats (lot 43B) */}
          <section hidden={step !== 3}>
            <h2 className="mt-1 text-[20px]">Le cadre de résultats</h2>
            <p className="mt-1 text-[14px] text-muted">
              Facultatif : on peut le compléter depuis la fiche du programme.
              Les valeurs de départ, les cibles et les jalons se fixent ensuite,
              avant de démarrer le suivi.
            </p>
            <div className="mt-4">
              <IndicatorPicker
                catalogue={catalogue}
                crops={crops}
                chosen={indicators}
                onChange={setIndicators}
              />
            </div>
          </section>

          {/* 5. Gestionnaire */}
          <section hidden={step !== 4}>
            <h2 className="mt-1 text-[20px]">Le gestionnaire du programme</h2>
            <p className="mt-1 text-[14px] text-muted">
              La personne de la porteuse qui suit le programme dans PEST AI.
              Elle reçoit son invitation par e-mail. Si elle est déjà membre de
              la porteuse, le rôle lui est simplement ajouté.
            </p>
            <label className="mt-4 flex items-center gap-2 text-[14px] font-semibold">
              <input
                type="checkbox"
                checked={!withManager}
                onChange={(e) => setWithManager(!e.target.checked)}
                className="size-4 accent-forest"
              />
              Désigner le gestionnaire plus tard
            </label>
            {withManager ? (
              <div className="mt-4">
                <PersonPicker withEmail />
              </div>
            ) : null}
          </section>

          {/* 6. Récapitulatif */}
          <section hidden={step !== 5}>
            <h2 className="mt-1 text-[20px]">Récapitulatif</h2>
            <dl className="mt-4 grid gap-x-6 gap-y-3 text-[14px] sm:grid-cols-[180px_minmax(0,1fr)]">
              <dt className="text-muted">Porteuse</dt>
              <dd className="font-semibold">{carrierName || "—"}</dd>
              <dt className="text-muted">Programme</dt>
              <dd className="font-semibold">{summary.name || "—"}</dd>
              <dt className="text-muted">Zone</dt>
              <dd>{summary.zone || "—"}</dd>
              <dt className="text-muted">Dates</dt>
              <dd>
                {summary.start_date
                  ? new Date(summary.start_date).toLocaleDateString("fr-FR")
                  : "—"}
                {summary.end_date
                  ? ` au ${new Date(summary.end_date).toLocaleDateString("fr-FR")}`
                  : " · sans date de fin"}
              </dd>
              <dt className="text-muted">Coopératives</dt>
              <dd>
                {chosenNames.length
                  ? chosenNames.join(", ")
                  : "Aucune pour l'instant"}
              </dd>
              <dt className="text-muted">Cadre de résultats</dt>
              <dd>
                {indicators.length
                  ? `${indicators.length} indicateur${indicators.length > 1 ? "s" : ""}`
                  : "Plus tard"}
              </dd>
              <dt className="text-muted">Gestionnaire</dt>
              <dd>
                {withManager && summary.phone_number
                  ? `${summary.first_name ?? ""} ${summary.last_name ?? ""}`.trim() ||
                    summary.phone_number
                  : "Plus tard"}
                {withManager && summary.email ? ` · ${summary.email}` : ""}
              </dd>
            </dl>
          </section>

          {problem || state.status === "error" ? (
            <p
              role="alert"
              className="mt-5 rounded-xl bg-danger-bg px-4 py-3 text-[14px] text-danger"
            >
              {problem || (state.status === "error" ? state.message : "")}
            </p>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            {step > 0 ? (
              <Button
                type="button"
                variant="ghost"
                onClick={() => go(step - 1)}
              >
                Retour
              </Button>
            ) : (
              <Link
                href="/admin/organisations"
                className="text-[14px] font-semibold text-muted hover:text-ink"
              >
                Annuler
              </Link>
            )}
            {step < STEPS.length - 1 ? (
              <Button key="suivant" type="button" onClick={() => go(step + 1)}>
                Continuer
              </Button>
            ) : (
              <Button key="ouvrir" type="submit" disabled={pending}>
                {pending ? "Ouverture…" : "Ouvrir le programme"}
              </Button>
            )}
          </div>
        </Card>
        {/* Sans gestionnaire, aucun champ de personne n'est envoyé. */}
        {!withManager ? (
          <input type="hidden" name="phone_number" value="" />
        ) : null}
      </form>
    </div>
  );
}

function Done({ state }: { state: Extract<OpenState, { status: "done" }> }) {
  return (
    <Card className="mx-auto max-w-2xl rounded-2xl p-6 sm:p-8">
      <CircleCheck className="size-10 text-success" aria-hidden />
      <h2 className="mt-3 text-[22px]">
        Programme « {state.programName} » ouvert
      </h2>
      {state.manager ? (
        <p className="mt-2 text-[14.5px]">
          {state.roleAdded
            ? `${state.manager} était déjà membre de la porteuse : le rôle de gestionnaire du programme lui est ajouté.`
            : state.emailed
              ? `${state.manager} a reçu son invitation par e-mail.`
              : `${state.manager} est invité comme gestionnaire du programme.`}
        </p>
      ) : (
        <p className="mt-2 text-[14.5px] text-muted">
          Aucun gestionnaire désigné pour l&apos;instant.
        </p>
      )}
      {state.code ? (
        <div className="mt-4 rounded-2xl bg-gold/15 px-4 py-3">
          <p className="inline-flex items-center gap-2 text-[14px] font-bold">
            <KeyRound className="size-4" aria-hidden /> Code d&apos;activation,
            affiché une seule fois
          </p>
          <p className="mt-1 text-[22px] font-bold tracking-widest tabular-nums">
            {state.code}
          </p>
          <p className="mt-1 text-[13px] text-muted">
            À transmettre au gestionnaire s&apos;il n&apos;a pas reçu
            l&apos;e-mail.
          </p>
        </div>
      ) : null}
      <div className="mt-6 flex flex-wrap gap-3">
        <Button asChild>
          <Link
            href={`/admin/organisations/${state.carrierId}?onglet=programmes`}
          >
            Voir le programme
          </Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href="/admin/organisations/ouvrir-programme">
            Ouvrir un autre programme
          </Link>
        </Button>
      </div>
    </Card>
  );
}
