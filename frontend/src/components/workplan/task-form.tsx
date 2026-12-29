"use client";

import { useActionState, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { KIND_LABELS, type Task, addDays, cropColor, diffDays } from "@/lib/workplan";
import { cn } from "@/lib/utils";

import { type FormState, createTask, updateTask } from "@/lib/workplan-actions";

const field =
  "mt-1.5 h-11 w-full rounded-xl border border-line-strong bg-canvas px-3 text-[14px] focus:border-brand-600 focus:outline-none";
const CROPS = [
  ["rice", "Riz"],
  ["maize", "Maïs"],
  ["chili", "Piment"],
  ["onion", "Oignon"],
  ["tomato", "Tomate"],
] as const;

/** Page entière « Confier une tâche » ou « Modifier la tâche » (pas de fenêtre surgissante). */
export function TaskForm({
  task,
  team,
  defaultStart,
  base,
}: {
  task?: Task;
  /** Agronomes à qui l'utilisateur peut confier une tâche (règle du lot 31). */
  team: { id: string; first_name: string; last_name: string }[];
  defaultStart: string;
  base: string;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(task ? updateTask : createTask, {
    status: "idle",
  });
  const [crop, setCrop] = useState(task?.crop?.code ?? "");
  const [start, setStart] = useState(task?.start_on ?? defaultStart);
  const [due, setDue] = useState(task?.due_on ?? addDays(defaultStart, 4));
  const span = start && due ? diffDays(due, start) + 1 : 0;

  return (
    <form action={action} className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      {task ? <input type="hidden" name="id" value={task.id} /> : null}
      <input type="hidden" name="base" value={base} />
      <div className="space-y-5">
        <Card className="rounded-2xl p-5 sm:p-6">
          <Step n={1} title="Le travail" text="Ce qu'il faut faire, en une phrase claire." />
          <label className="mt-4 block">
            <span className="text-[13px] font-semibold">Titre</span>
            <input name="title" required maxLength={200} defaultValue={task?.title} placeholder="Relire les fiches de la pyriculture du riz" className={field} />
          </label>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-[13px] font-semibold">Type de travail</span>
              <select name="kind" defaultValue={task?.kind ?? "knowledge"} className={field}>
                {Object.entries(KIND_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <fieldset>
              <legend className="text-[13px] font-semibold">Culture</legend>
              <input type="hidden" name="crop" value={crop} />
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {[["", "Aucune"] as const, ...CROPS].map(([code, label]) => (
                  <button
                    key={code || "none"}
                    type="button"
                    onClick={() => setCrop(code)}
                    aria-pressed={crop === code}
                    className={cn(
                      "inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-[13px] font-semibold",
                      crop === code ? "border-forest bg-brand-50 text-forest" : "border-line hover:border-line-strong",
                    )}
                  >
                    {code ? <span className={cn("size-2.5 rounded-full", cropColor(code).dot)} aria-hidden /> : null}
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
          {/* Lot 47 : fiche complète. */}
          <label className="mt-4 block">
            <span className="text-[13px] font-semibold">Objectif</span>
            <textarea
              name="objective"
              rows={2}
              defaultValue={task?.objective}
              placeholder="Pourquoi cette tâche compte."
              className="mt-1.5 w-full resize-y rounded-xl border border-line-strong bg-canvas px-3.5 py-2.5 text-[14px] leading-[21px] focus:border-brand-600 focus:outline-none"
            />
          </label>
          <label className="mt-4 block">
            <span className="text-[13px] font-semibold">Étapes à cocher (une par ligne)</span>
            <textarea
              name="steps"
              rows={5}
              defaultValue={task?.steps?.map((s) => s.text).join("\n")}
              placeholder={"Ouvrir la page des calendriers\nRenseigner les dates de semis\nValider"}
              className="mt-1.5 w-full resize-y rounded-xl border border-line-strong bg-canvas px-3.5 py-2.5 text-[14px] leading-[21px] focus:border-brand-600 focus:outline-none"
            />
          </label>
          <label className="mt-4 block">
            <span className="text-[13px] font-semibold">Résultat attendu</span>
            <textarea
              name="deliverable"
              rows={2}
              defaultValue={task?.deliverable}
              className="mt-1.5 w-full resize-y rounded-xl border border-line-strong bg-canvas px-3.5 py-2.5 text-[14px] leading-[21px] focus:border-brand-600 focus:outline-none"
            />
          </label>
          <label className="mt-4 block">
            <span className="text-[13px] font-semibold">Sources à utiliser</span>
            <textarea
              name="sources"
              rows={2}
              defaultValue={task?.sources}
              className="mt-1.5 w-full resize-y rounded-xl border border-line-strong bg-canvas px-3.5 py-2.5 text-[14px] leading-[21px] focus:border-brand-600 focus:outline-none"
            />
          </label>
          <label className="mt-4 block">
            <span className="text-[13px] font-semibold">Autres consignes</span>
            <textarea
              name="description"
              rows={5}
              defaultValue={task?.description}
              placeholder="Précisions, contacts, points d'attention…"
              className="mt-1.5 w-full resize-y rounded-xl border border-line-strong bg-canvas px-3.5 py-2.5 text-[14px] leading-[21px] focus:border-brand-600 focus:outline-none"
            />
          </label>
          <label className="mt-4 block">
            <span className="text-[13px] font-semibold">Page où faire le travail (facultatif)</span>
            <input name="link" defaultValue={task?.link} placeholder="/connaissances/itineraires" className={field} />
          </label>
        </Card>

        <Card className="rounded-2xl p-5 sm:p-6">
          <Step n={2} title="Qui et quand" text="La personne, la période et la charge estimée." />
          <label className="mt-4 block">
            <span className="text-[13px] font-semibold">Confiée à</span>
            <select name="assignee" required defaultValue={task?.assignee.id ?? ""} className={field}>
              <option value="" disabled>
                Choisir un agronome
              </option>
              {team.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.first_name} {p.last_name}
                </option>
              ))}
            </select>
          </label>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <label className="block">
              <span className="text-[13px] font-semibold">Début</span>
              <input type="date" name="start_on" required value={start} onChange={(e) => setStart(e.currentTarget.value)} className={field} />
            </label>
            <label className="block">
              <span className="text-[13px] font-semibold">Échéance</span>
              <input type="date" name="due_on" required min={start} value={due} onChange={(e) => setDue(e.currentTarget.value)} className={field} />
            </label>
            <label className="block">
              <span className="text-[13px] font-semibold">Charge (jours)</span>
              <input name="effort_days" inputMode="decimal" required defaultValue={task?.effort_days ?? "1"} className={field} />
            </label>
          </div>
          <label className="mt-4 flex items-center gap-2.5 text-[14px]">
            <input type="checkbox" name="priority" value="high" defaultChecked={task?.priority === "high"} className="size-4 accent-[#184429]" />
            Priorité haute
          </label>
        </Card>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
        <Card className="rounded-2xl p-5">
          <p className="text-[12px] font-semibold text-muted">Récapitulatif</p>
          <p className="mt-2 text-[14px]">
            {span > 0 ? (
              <>
                <strong>{span} jour{span > 1 ? "s" : ""}</strong> de calendrier, rappels au début, 2 jours avant l&apos;échéance et en cas de retard.
              </>
            ) : (
              "Choisissez les dates."
            )}
          </p>
          {state.status === "error" ? (
            <Alert tone="danger" className="mt-3">
              {state.message}
            </Alert>
          ) : null}
          <Button type="submit" variant="gold" size="lg" className="mt-4 w-full" disabled={pending}>
            {pending ? "Enregistrement…" : task ? "Enregistrer" : "Confier la tâche"}
          </Button>
        </Card>
      </aside>
    </form>
  );
}

function Step({ n, title, text }: { n: number; title: string; text: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-forest text-[13px] font-bold text-white">{n}</span>
      <div>
        <h2 className="font-display text-[16px] font-bold">{title}</h2>
        <p className="text-[13px] text-muted">{text}</p>
      </div>
    </div>
  );
}
