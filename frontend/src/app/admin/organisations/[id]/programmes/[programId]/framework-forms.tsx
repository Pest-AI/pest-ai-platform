"use client";

import { Plus, RefreshCw, Trash2 } from "lucide-react";
import { useActionState, useState } from "react";

import { IndicatorPicker } from "@/components/indicator-picker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { components } from "@/lib/api/schema";
import {
  type CatalogueIndicator,
  FREQUENCY_LABELS,
  type FrameworkIndicator,
  showValue,
} from "@/lib/monitoring";
import { formatDate } from "@/lib/spaces";

import {
  type FrameworkState,
  installFramework,
  recompute,
  saveIndicator,
  startMonitoring,
  validateFromConsole,
} from "./actions";

const FIELD =
  "mt-1 h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-[14px] focus:border-brand-600 focus:outline-none disabled:bg-surface disabled:text-muted";
const IDLE: FrameworkState = { status: "idle" };

function Ids({
  organization,
  program,
}: {
  organization: string;
  program: string;
}) {
  return (
    <>
      <input type="hidden" name="organization_id" value={organization} />
      <input type="hidden" name="program_id" value={program} />
    </>
  );
}

function Message({ state }: { state: FrameworkState }) {
  if (state.status === "idle") return null;
  return (
    <p
      role={state.status === "error" ? "alert" : "status"}
      className={
        state.status === "error"
          ? "rounded-xl bg-danger-bg px-3 py-2 text-[13.5px] text-danger"
          : "text-[13.5px] font-semibold text-success"
      }
    >
      {state.message}
    </p>
  );
}

/** Choix des indicateurs (console) : la liste envoyée remplace la précédente. */
export function FrameworkPicker({
  organization,
  program,
  catalogue,
  crops,
  initial,
}: {
  organization: string;
  program: string;
  catalogue: CatalogueIndicator[];
  crops: { code: string; name_fr: string }[];
  initial: string[];
}) {
  const [state, action, pending] = useActionState(installFramework, IDLE);
  const [chosen, setChosen] = useState(initial);
  return (
    <form action={action}>
      <Ids organization={organization} program={program} />
      <IndicatorPicker
        catalogue={catalogue}
        crops={crops}
        chosen={chosen}
        onChange={setChosen}
      />
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Enregistrement…" : "Enregistrer le cadre"}
        </Button>
        <p className="text-[13px] text-muted">
          Un indicateur décoché est retiré du programme, jamais supprimé.
        </p>
        <Message state={state} />
      </div>
    </form>
  );
}

/** Valeur de départ, cible, fréquence et jalons d'un indicateur. */
export function IndicatorForm({
  organization,
  program,
  row,
  started,
  readOnly,
}: {
  organization: string;
  program: string;
  row: FrameworkIndicator;
  started: boolean;
  readOnly: boolean;
}) {
  const [state, action, pending] = useActionState(saveIndicator, IDLE);
  const [baseline, setBaseline] = useState(row.baseline_value ?? "");
  const [source, setSource] = useState(row.baseline_source ?? "");
  const [baselineDate, setBaselineDate] = useState(row.baseline_date ?? "");
  const [milestones, setMilestones] = useState(
    row.milestones.length
      ? row.milestones.map((m) => ({ due_date: m.due_date, value: m.value }))
      : [{ due_date: "", value: "" }],
  );
  const unit = row.indicator.unit;
  const waiting = row.indicator.method_status === "to_validate";
  const proposal = row.suggested_baseline;
  const usable = proposal && !proposal.masked && proposal.value !== null;

  return (
    <Card className="p-5">
      <form action={action} className="space-y-4">
        <Ids organization={organization} program={program} />
        <input type="hidden" name="indicator_id" value={row.id} />
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12.5px] font-bold text-muted">{row.code}</p>
            <h3 className="text-[16px]">{row.title}</h3>
            <p className="mt-0.5 text-[13px] text-muted">
              {row.indicator.unit} · {row.indicator.source}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {row.indicator.kind === "declared" ? (
              <Badge tone="info">Déclaré par l&apos;ONG</Badge>
            ) : waiting ? (
              <Badge tone="warning">Méthode à valider</Badge>
            ) : (
              <Badge tone="brand">Calculé</Badge>
            )}
          </div>
        </div>

        {waiting ? (
          <p className="rounded-xl bg-warning-bg px-3 py-2 text-[13.5px]">
            {row.indicator.method}
          </p>
        ) : null}

        {started && row.last_value ? (
          <p className="text-[13.5px]">
            <span className="text-muted">
              Dernière valeur ({formatDate(row.last_value.period_start)} au{" "}
              {formatDate(row.last_value.period_end)}) :{" "}
            </span>
            <span className="font-bold">{showValue(row.last_value, unit)}</span>
            {row.last_value.masked ? (
              <span className="text-muted"> · moins de 5 personnes</span>
            ) : null}
          </p>
        ) : null}

        {waiting ? null : (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block">
                <span className="text-[13px] font-semibold">
                  Valeur de départ ({unit})
                </span>
                <input
                  name="baseline_value"
                  inputMode="decimal"
                  value={baseline}
                  onChange={(e) => setBaseline(e.target.value)}
                  disabled={readOnly}
                  className={FIELD}
                />
              </label>
              <label className="block">
                <span className="text-[13px] font-semibold">
                  Date du départ
                </span>
                <input
                  name="baseline_date"
                  type="date"
                  value={baselineDate}
                  onChange={(e) => setBaselineDate(e.target.value)}
                  disabled={readOnly}
                  className={FIELD}
                />
              </label>
              <label className="block">
                <span className="text-[13px] font-semibold">
                  Cible ({unit})
                </span>
                <input
                  name="target_value"
                  inputMode="decimal"
                  defaultValue={row.target_value ?? ""}
                  disabled={readOnly}
                  className={FIELD}
                />
              </label>
              <label className="block">
                <span className="text-[13px] font-semibold">Fréquence</span>
                <select
                  name={started ? undefined : "frequency"}
                  defaultValue={row.frequency}
                  disabled={readOnly || started}
                  className={FIELD}
                >
                  {Object.entries(FREQUENCY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block sm:col-span-2 lg:col-span-4">
                <span className="text-[13px] font-semibold">
                  Source de la valeur de départ
                </span>
                <input
                  name="baseline_source"
                  maxLength={300}
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  placeholder="Enquête de départ, rapport, calcul PEST AI…"
                  disabled={readOnly}
                  className={FIELD}
                />
              </label>
            </div>

            {proposal && !readOnly ? (
              <div className="flex flex-wrap items-center gap-3 rounded-xl bg-surface px-3 py-2 text-[13.5px]">
                <span>
                  Calcul PEST AI avant le début du programme (
                  {proposal.period_start === proposal.period_end
                    ? `au ${formatDate(proposal.period_end)}`
                    : `du ${formatDate(proposal.period_start)} au ${formatDate(proposal.period_end)}`}
                  ) : <strong>{showValue(proposal, unit)}</strong>
                </span>
                {usable ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setBaseline(proposal.value ?? "");
                      setBaselineDate(proposal.period_end);
                      setSource("Calcul PEST AI, avant le début du programme");
                    }}
                  >
                    Utiliser cette valeur
                  </Button>
                ) : null}
              </div>
            ) : null}

            <div>
              <p className="text-[13px] font-semibold">
                Jalons{" "}
                <span className="font-normal text-muted">
                  (valeur attendue à une date)
                </span>
              </p>
              <div className="mt-1 space-y-2">
                {milestones.map((m, i) => (
                  <div key={i} className="flex flex-wrap items-center gap-2">
                    <input
                      name="milestone_date"
                      type="date"
                      aria-label={`Date du jalon ${i + 1}`}
                      value={m.due_date}
                      onChange={(e) =>
                        setMilestones((all) =>
                          all.map((x, j) =>
                            j === i ? { ...x, due_date: e.target.value } : x,
                          ),
                        )
                      }
                      disabled={readOnly}
                      className={`${FIELD} mt-0 w-44`}
                    />
                    <input
                      name="milestone_value"
                      inputMode="decimal"
                      aria-label={`Valeur du jalon ${i + 1}`}
                      placeholder={unit}
                      value={m.value}
                      onChange={(e) =>
                        setMilestones((all) =>
                          all.map((x, j) =>
                            j === i ? { ...x, value: e.target.value } : x,
                          ),
                        )
                      }
                      disabled={readOnly}
                      className={`${FIELD} mt-0 w-36`}
                    />
                    {!readOnly && milestones.length > 1 ? (
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={`Retirer le jalon ${i + 1}`}
                        onClick={() =>
                          setMilestones((all) => all.filter((_, j) => j !== i))
                        }
                      >
                        <Trash2 aria-hidden />
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
              {!readOnly && milestones.length < 10 ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="mt-1"
                  onClick={() =>
                    setMilestones((all) => [
                      ...all,
                      { due_date: "", value: "" },
                    ])
                  }
                >
                  <Plus aria-hidden /> Ajouter un jalon
                </Button>
              ) : null}
            </div>
          </>
        )}

        {!readOnly && !waiting ? (
          <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
            <Button type="submit" size="sm" disabled={pending}>
              {pending ? "Enregistrement…" : "Enregistrer"}
            </Button>
            <Message state={state} />
          </div>
        ) : null}
      </form>
    </Card>
  );
}

/** Démarrer le suivi, ou recalculer une fois démarré. */
export function MonitoringActions({
  organization,
  program,
  started,
  missing,
  computedAt,
}: {
  organization: string;
  program: string;
  started: boolean;
  missing: string[];
  computedAt: string | null;
}) {
  const [startState, startAction, starting] = useActionState(
    startMonitoring,
    IDLE,
  );
  const [state, action, pending] = useActionState(recompute, IDLE);
  if (!started)
    return (
      <form action={startAction} className="space-y-3">
        <Ids organization={organization} program={program} />
        {missing.length ? (
          <div className="rounded-xl bg-warning-bg px-3 py-2 text-[13.5px]">
            <p className="font-semibold">Avant de démarrer :</p>
            <ul className="mt-1 list-disc pl-5">
              {missing.slice(0, 8).map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
            {missing.length > 8 ? (
              <p className="mt-1 text-muted">
                Et {missing.length - 8} autre(s) point(s).
              </p>
            ) : null}
          </div>
        ) : (
          <p className="text-[13.5px]">
            Tout est prêt. Une fois démarré, la fréquence des indicateurs ne
            change plus et les valeurs sont calculées tout de suite.
          </p>
        )}
        <Button type="submit" disabled={starting || missing.length > 0}>
          {starting ? "Démarrage…" : "Démarrer le suivi"}
        </Button>
        <Message state={startState} />
      </form>
    );
  return (
    <form action={action} className="space-y-3">
      <Ids organization={organization} program={program} />
      <p className="text-[13.5px]">
        {computedAt
          ? `Dernier calcul : ${new Date(computedAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}.`
          : "Pas encore calculé."}{" "}
        <span className="text-muted">
          Le calcul se relance aussi tout seul quand l&apos;ONG ouvre son espace
          (plus de 24 heures).
        </span>
      </p>
      <Button type="submit" variant="secondary" disabled={pending}>
        <RefreshCw aria-hidden />
        {pending ? "Calcul…" : "Recalculer maintenant"}
      </Button>
      <Message state={state} />
    </form>
  );
}

type Pending = components["schemas"]["PendingValue"];

/** Lot 43C : valeurs déclarées en attente ; PEST AI valide en dernier recours. */
export function PendingValues({
  organization,
  program,
  rows,
}: {
  organization: string;
  program: string;
  rows: Pending[];
}) {
  const [state, action, pending] = useActionState(validateFromConsole, IDLE);
  return (
    <div className="space-y-3">
      <p className="text-[13px] text-muted">
        À faire valider par une autre personne de l&apos;organisation. Si elle
        n&apos;a personne d&apos;autre, PEST AI peut valider ici ; c&apos;est
        tracé.
      </p>
      <ul className="space-y-2">
        {rows.map((v) => (
          <li key={v.id} className="rounded-xl bg-surface p-3 text-[13.5px]">
            <p className="font-bold">
              {v.code} · {v.title}
            </p>
            <p>
              {formatDate(v.period_start)} au {formatDate(v.period_end)} :{" "}
              <strong>
                {showValue({ value: v.value, masked: false }, v.unit)}
              </strong>
            </p>
            <p className="text-muted">
              Saisie par {v.submitted_by_name ?? "—"}
              {v.submitted_at ? ` le ${formatDate(v.submitted_at)}` : ""}
            </p>
            <ul className="mt-1 flex flex-wrap gap-2">
              {v.evidence.map((e) => (
                <li key={e.id}>
                  <a
                    href={`/admin/pieces/${program}/${v.id}/${e.id}`}
                    target="_blank"
                    rel="noopener"
                    className="font-semibold text-forest hover:underline"
                  >
                    {e.filename}
                  </a>
                </li>
              ))}
            </ul>
            <form action={action} className="mt-2">
              <Ids organization={organization} program={program} />
              <input type="hidden" name="value_id" value={v.id} />
              <Button
                type="submit"
                size="sm"
                variant="secondary"
                disabled={pending}
              >
                Valider (PEST AI)
              </Button>
            </form>
          </li>
        ))}
      </ul>
      <Message state={state} />
    </div>
  );
}
