"use client";

import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { type FormState, assignCrop } from "@/lib/workplan-actions";
import { addDays, dayLabel, diffDays, formatDays } from "@/lib/workplan";

type Person = { id: string; name: string; principal: boolean };
type Line = {
  kind: string;
  label: string;
  start_on: string;
  due_on: string;
  effort_days: string;
  to: "owner" | "reviewer";
};

const FIELD =
  "mt-1.5 h-11 w-full rounded-xl border border-line-strong bg-canvas px-3 text-[14px] focus:border-brand-600 focus:outline-none";
const short = (d: string) => dayLabel(d, { day: "numeric", month: "short" });

/** Lot 41 : responsable, relecteur facultatif et début ; les échéances suivent la date. */
export function AssignCropForm({
  code,
  crop,
  people,
  current,
  reference,
  schedule,
  detailHref,
  cropsBase,
}: {
  code: string;
  crop: string;
  people: Person[];
  current: { owner: string; reviewer: string } | null;
  reference: string;
  schedule: Line[];
  detailHref: string;
  cropsBase: string;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    assignCrop,
    { status: "idle" },
  );
  const [owner, setOwner] = useState(current?.owner ?? "");
  const [reviewer, setReviewer] = useState(current?.reviewer ?? "");
  const [start, setStart] = useState(reference);
  const shift = /^\d{4}-\d{2}-\d{2}$/.test(start)
    ? diffDays(start, reference)
    : 0;
  const lines = schedule.filter((l) => l.to === "owner" || reviewer);
  const who = (id: string) => people.find((p) => p.id === id)?.name ?? "";
  const load = lines.reduce(
    (acc, l) => {
      acc[l.to] += Number(l.effort_days);
      return acc;
    },
    { owner: 0, reviewer: 0 },
  );

  if (!people.length)
    return (
      <Card className="rounded-2xl p-6 text-[14px]">
        Aucun agronome à qui vous pouvez confier une culture. Les agronomes
        principaux sont confiés par la console.
      </Card>
    );

  return (
    <form
      action={action}
      className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]"
    >
      <input type="hidden" name="code" value={code} />
      <input type="hidden" name="back" value={detailHref} />
      <Card className="rounded-2xl p-5 sm:p-7">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-[13px] font-semibold">Responsable</span>
            <select
              name="owner"
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              required
              className={FIELD}
            >
              <option value="">Choisir…</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.principal ? " (principal)" : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[13px] font-semibold">
              Relecteur{" "}
              <span className="font-normal text-muted">(facultatif)</span>
            </span>
            <select
              name="reviewer"
              value={reviewer}
              onChange={(e) => setReviewer(e.target.value)}
              className={FIELD}
            >
              <option value="">Pas de relecture</option>
              {people
                .filter((p) => p.id !== owner)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[13px] font-semibold">Début du travail</span>
            <input
              name="start_on"
              type="date"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              required
              className={FIELD}
            />
          </label>
        </div>
        <p className="mt-5 rounded-xl bg-surface px-4 py-3 text-[13.5px] text-muted">
          Le responsable reçoit aussi les fiches {crop.toLowerCase()} à valider.
          Chacun est prévenu et voit ses échéances dans « À faire » et dans son
          agenda.
        </p>
        {state.status === "error" ? (
          <p
            role="alert"
            className="mt-4 rounded-xl bg-danger-bg px-4 py-3 text-[14px] text-danger"
          >
            {state.message}
          </p>
        ) : null}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
          <a
            href={detailHref}
            className="text-[14px] font-semibold text-muted hover:text-ink"
          >
            Annuler
          </a>
          <Button type="submit" disabled={pending || !owner}>
            {pending ? "Enregistrement…" : `Confier ${crop.toLowerCase()}`}
          </Button>
        </div>
      </Card>
      <Card className="rounded-2xl p-5">
        <h2 className="font-display text-[15px] font-bold">Échéances</h2>
        <p className="mt-1 text-[13px] text-muted">
          {owner
            ? `${who(owner)} : ${formatDays(load.owner)}`
            : "Responsable : à choisir"}
          {reviewer ? ` · ${who(reviewer)} : ${formatDays(load.reviewer)}` : ""}
        </p>
        <ol className="mt-4 space-y-2.5 text-[13.5px]">
          {lines.map((l) => (
            <li
              key={l.kind}
              className="flex items-baseline justify-between gap-3"
            >
              <span>
                {l.label}
                {l.to === "reviewer" ? (
                  <span className="text-muted"> · relecteur</span>
                ) : null}
              </span>
              <span className="whitespace-nowrap text-muted">
                {short(addDays(l.start_on, shift))} au{" "}
                {short(addDays(l.due_on, shift))}
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-[12.5px] text-muted">
          Les dates de chaque tâche restent modifiables ensuite dans le{" "}
          <a
            className="font-semibold text-forest hover:underline"
            href={
              cropsBase.startsWith("/admin")
                ? "/admin/programme"
                : "/agronome/programme"
            }
          >
            programme
          </a>
          .
        </p>
      </Card>
    </form>
  );
}
