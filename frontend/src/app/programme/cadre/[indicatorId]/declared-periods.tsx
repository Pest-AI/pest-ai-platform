"use client";

import { Check, FileText, Paperclip, X } from "lucide-react";
import { useActionState, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { components } from "@/lib/api/schema";
import { periodLabel, showValue } from "@/lib/monitoring";
import { formatDate } from "@/lib/spaces";

import { reviewValue, submitValue, type TargetsState } from "./actions";

type Period = components["schemas"]["DeclaredPeriod"];

const STATES: Record<
  string,
  { label: string; tone: "neutral" | "warning" | "info" | "success" | "danger" }
> = {
  to_enter: { label: "À saisir", tone: "neutral" },
  overdue: { label: "Saisie en retard", tone: "warning" },
  submitted: { label: "À valider", tone: "info" },
  validated: { label: "Validée", tone: "success" },
  rejected: { label: "Rejetée", tone: "danger" },
};
const FIELD =
  "mt-1 h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-[14px] focus:border-brand-600 focus:outline-none";
const IDLE: TargetsState = { status: "idle" };

function Message({ state }: { state: TargetsState }) {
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

function EntryForm({
  ids,
  period,
  unit,
  people,
}: {
  ids: { programId: string; indicatorId: string };
  period: Period;
  unit: string;
  people: boolean;
}) {
  const [state, action, pending] = useActionState(submitValue, IDLE);
  const needsFile = period.evidence.length === 0;
  return (
    <form action={action} className="mt-3 space-y-3 rounded-xl bg-surface p-4">
      <input type="hidden" name="program_id" value={ids.programId} />
      <input type="hidden" name="indicator_id" value={ids.indicatorId} />
      <input type="hidden" name="period_start" value={period.period_start} />
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block">
          <span className="text-[13px] font-semibold">Valeur ({unit})</span>
          <input
            name="value"
            inputMode="decimal"
            required
            defaultValue={period.value ?? ""}
            className={FIELD}
          />
        </label>
        {people ? (
          <>
            <label className="block">
              <span className="text-[13px] font-semibold">Dont femmes</span>
              <input
                name="women"
                inputMode="numeric"
                required
                defaultValue={period.women ?? ""}
                className={FIELD}
              />
            </label>
            <label className="block">
              <span className="text-[13px] font-semibold">Dont hommes</span>
              <input
                name="men"
                inputMode="numeric"
                required
                defaultValue={period.men ?? ""}
                className={FIELD}
              />
            </label>
          </>
        ) : null}
      </div>
      <label className="block">
        <span className="text-[13px] font-semibold">
          Commentaire{" "}
          <span className="font-normal text-muted">(facultatif)</span>
        </span>
        <textarea
          name="comment"
          rows={2}
          maxLength={2000}
          defaultValue={period.comment}
          className="mt-1 w-full rounded-xl border border-line-strong bg-canvas px-3 py-2 text-[14px] focus:border-brand-600 focus:outline-none"
        />
      </label>
      <label className="block">
        <span className="text-[13px] font-semibold">
          Pièces justificatives{" "}
          <span className="font-normal text-muted">
            ({needsFile ? "au moins une" : "facultatif : déjà jointe"}, PDF ou
            photo, 4 Mo au plus)
          </span>
        </span>
        <input
          name="files"
          type="file"
          multiple
          required={needsFile}
          accept="application/pdf,image/jpeg,image/png,image/webp"
          className="mt-1 block w-full text-[13.5px] file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:font-semibold file:text-forest"
        />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Envoi…" : "Soumettre pour validation"}
        </Button>
        <Message state={state} />
      </div>
    </form>
  );
}

function ReviewForm({
  ids,
  valueId,
}: {
  ids: { programId: string; indicatorId: string };
  valueId: string;
}) {
  const [state, action, pending] = useActionState(reviewValue, IDLE);
  const [rejecting, setRejecting] = useState(false);
  return (
    <form action={action} className="mt-3 space-y-2">
      <input type="hidden" name="program_id" value={ids.programId} />
      <input type="hidden" name="indicator_id" value={ids.indicatorId} />
      <input type="hidden" name="value_id" value={valueId} />
      {rejecting ? (
        <label className="block">
          <span className="text-[13px] font-semibold">Motif du rejet</span>
          <input name="reason" required maxLength={500} className={FIELD} />
        </label>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        {rejecting ? (
          <>
            <Button
              type="submit"
              size="sm"
              variant="danger"
              name="decision"
              value="reject"
              disabled={pending}
            >
              Rejeter
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setRejecting(false)}
            >
              Annuler
            </Button>
          </>
        ) : (
          <>
            <Button
              type="submit"
              size="sm"
              name="decision"
              value="validate"
              disabled={pending}
            >
              <Check aria-hidden /> Valider
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setRejecting(true)}
            >
              <X aria-hidden /> Rejeter
            </Button>
          </>
        )}
        <Message state={state} />
      </div>
    </form>
  );
}

/** Lot 43C : périodes d'un indicateur déclaré (saisie, pièces, validation par un collègue). */
export function DeclaredPeriods({
  programId,
  indicatorId,
  frequency,
  unit,
  people,
  periods,
}: {
  programId: string;
  indicatorId: string;
  frequency: string;
  unit: string;
  people: boolean;
  periods: Period[];
}) {
  const ids = { programId, indicatorId };
  const [open, setOpen] = useState<string | null>(null);
  const rows = [...periods].reverse();
  return (
    <ul className="divide-y divide-line">
      {rows.map((p) => {
        const state = STATES[p.state] ?? STATES.to_enter;
        const editing = open === p.period_start;
        return (
          <li key={p.period_start} className="px-5 py-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-bold">
                  {periodLabel(p.period_start, frequency)}{" "}
                  <span className="text-[12.5px] font-normal text-muted">
                    ({formatDate(p.period_start)} au {formatDate(p.period_end)})
                  </span>
                </p>
                <p className="text-[13px] text-muted">
                  Échéance de saisie : {formatDate(p.deadline)}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {p.value_id ? (
                  <span className="text-[15px] font-bold tabular-nums">
                    {showValue(p, unit)}
                  </span>
                ) : null}
                <Badge tone={state?.tone ?? "neutral"}>{state?.label}</Badge>
              </div>
            </div>

            {p.value_id ? (
              <div className="mt-2 space-y-1 text-[13.5px]">
                {people && !p.masked && p.women !== null ? (
                  <p>
                    Dont {p.women} femme{(p.women ?? 0) > 1 ? "s" : ""} et{" "}
                    {p.men} homme{(p.men ?? 0) > 1 ? "s" : ""}.
                  </p>
                ) : null}
                {p.comment ? (
                  <p className="text-muted">« {p.comment} »</p>
                ) : null}
                <p className="text-muted">
                  Saisie par {p.submitted_by_name ?? "—"}
                  {p.submitted_at ? ` le ${formatDate(p.submitted_at)}` : ""}
                  {p.validated_by_name
                    ? ` · validée par ${p.validated_by_name}${p.validated_from_console ? " (PEST AI)" : ""}${p.validated_at ? ` le ${formatDate(p.validated_at)}` : ""}`
                    : ""}
                </p>
                {p.state === "rejected" ? (
                  <p className="rounded-xl bg-danger-bg px-3 py-2 text-danger">
                    Rejetée par {p.rejected_by_name ?? "—"} :{" "}
                    {p.rejection_reason}
                  </p>
                ) : null}
                {p.evidence.length ? (
                  <ul className="flex flex-wrap gap-2 pt-1">
                    {p.evidence.map((e) => (
                      <li key={e.id}>
                        <a
                          href={`/pieces/${programId}/${p.value_id}/${e.id}`}
                          target="_blank"
                          rel="noopener"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-2.5 py-1 text-[12.5px] font-semibold hover:bg-surface"
                        >
                          {e.content_type === "application/pdf" ? (
                            <FileText className="size-3.5" aria-hidden />
                          ) : (
                            <Paperclip className="size-3.5" aria-hidden />
                          )}
                          {e.filename}
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}

            {p.can_review && p.value_id ? (
              <ReviewForm ids={ids} valueId={p.value_id} />
            ) : null}

            {p.can_submit ? (
              editing ? (
                <EntryForm ids={ids} period={p} unit={unit} people={people} />
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant={p.value_id ? "ghost" : "secondary"}
                  className="mt-2"
                  onClick={() => setOpen(p.period_start)}
                >
                  {p.value_id ? "Corriger la saisie" : "Saisir la valeur"}
                </Button>
              )
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
