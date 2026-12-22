"use client";

import { CalendarClock, MapPin, Phone, PhoneOff, UserRound } from "lucide-react";
import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";

import { Alert } from "@/components/ui/alert";
import { formatPhone } from "@/lib/phone";
import {
  type Prospect,
  STAGES,
  type StageKey,
  isDue,
  sectorLabel,
  shortName,
} from "@/lib/prospects";
import { formatDate } from "@/lib/spaces";
import { cn } from "@/lib/utils";

import { moveStage } from "./actions";

/**
 * Tableau Kanban du répertoire : une colonne par étape. On glisse une carte d'une colonne à
 * l'autre (souris), ou on choisit l'étape dans la carte (clavier, écran tactile).
 */
export function KanbanBoard({ prospects, today }: { prospects: Prospect[]; today: string }) {
  const [items, setStage] = useOptimistic(prospects, (state, move: { id: string; stage: StageKey }) =>
    state.map((p) => (p.id === move.id ? { ...p, stage: move.stage } : p)),
  );
  const [, startTransition] = useTransition();
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<StageKey | null>(null);
  const [error, setError] = useState<string | null>(null);

  function move(id: string, stage: StageKey) {
    const current = items.find((p) => p.id === id);
    if (!current || current.stage === stage) return;
    if (stage === "opened" && !current.organization_id) {
      setError("Pour passer une coopérative à « Ouverte sur PEST AI », ouvrez sa fiche puis « Ouvrir sur PEST AI ».");
      return;
    }
    setError(null);
    startTransition(async () => {
      setStage({ id, stage });
      const result = await moveStage(id, stage);
      if (result.status === "error") setError(result.message ?? "Le changement n'a pas été enregistré.");
    });
  }

  return (
    <div className="mt-4">
      {error ? (
        <Alert tone="danger" className="mb-3">
          {error}
        </Alert>
      ) : null}
      <div className="-mx-4 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0">
        <div className="grid grid-cols-[repeat(6,minmax(172px,1fr))] gap-3">
          {STAGES.map((stage) => {
            const cards = items.filter((p) => p.stage === stage.key);
            return (
              <section
                key={stage.key}
                aria-label={stage.label}
                onDragOver={(e) => {
                  if (!dragging) return;
                  e.preventDefault();
                  setOver(stage.key);
                }}
                onDragLeave={() => setOver((o) => (o === stage.key ? null : o))}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = e.dataTransfer.getData("text/plain") || dragging;
                  setOver(null);
                  setDragging(null);
                  if (id) move(id, stage.key);
                }}
                className={cn(
                  "flex max-h-[calc(100vh-140px)] min-h-[420px] flex-col rounded-2xl bg-subtle/70 p-2 transition-colors",
                  over === stage.key && "bg-brand-50 ring-2 ring-leaf/50",
                )}
              >
                <header className="flex items-center justify-between gap-2 px-2 pt-1.5 pb-2.5">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className={cn("size-2.5 shrink-0 rounded-full", stage.dot)} aria-hidden />
                    <h3 className="truncate text-[13px] font-bold">{stage.label}</h3>
                  </span>
                  <span className="tabular rounded-full bg-canvas px-2 py-0.5 font-mono text-[12px] font-semibold text-muted">
                    {cards.length}
                  </span>
                </header>
                <ul className="-mx-1 flex flex-1 flex-col gap-2 overflow-y-auto px-1 pb-1">
                  {cards.map((p) => (
                    <Card
                      key={p.id}
                      prospect={p}
                      today={today}
                      dragging={dragging === p.id}
                      onDragStart={() => setDragging(p.id)}
                      onDragEnd={() => {
                        setDragging(null);
                        setOver(null);
                      }}
                      onMove={(s) => move(p.id, s)}
                    />
                  ))}
                  {cards.length === 0 ? (
                    <li className="grid flex-1 place-items-center rounded-xl border border-dashed border-line-strong/60 px-3 py-8 text-center text-[12px] text-muted">
                      {stage.hint}
                    </li>
                  ) : null}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Card({
  prospect: p,
  today,
  dragging,
  onDragStart,
  onDragEnd,
  onMove,
}: {
  prospect: Prospect;
  today: string;
  dragging: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onMove: (stage: StageKey) => void;
}) {
  const due = isDue(p.next_action_on, today) && !["opened", "declined"].includes(p.stage);
  const place = p.commune?.name ?? p.commune_name ?? "";
  return (
    <li
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", p.id);
        e.dataTransfer.effectAllowed = "move";
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      className={cn(
        "group relative cursor-grab rounded-xl bg-canvas p-3 shadow-card transition-[box-shadow,opacity] hover:shadow-pop active:cursor-grabbing",
        dragging && "opacity-40",
      )}
    >
      <Link
        href={`/admin/repertoire/${p.id}`}
        className="block text-[13px] leading-[18px] font-semibold text-ink after:absolute after:inset-0 hover:text-forest"
        title={p.name}
        draggable={false}
      >
        <span className="line-clamp-2">{shortName(p.name)}</span>
      </Link>
      <p className="mt-1 text-[11px] font-semibold text-muted">{sectorLabel(p.sector)}</p>
      <dl className="mt-2.5 space-y-1 text-[12px] text-muted">
        {place || p.department_name ? (
          <div className="flex items-center gap-1.5">
            <MapPin className="size-3.5 shrink-0" aria-hidden />
            <dt className="sr-only">Localité</dt>
            <dd className="truncate">{[place, p.department_name].filter(Boolean).join(", ")}</dd>
          </div>
        ) : null}
        {p.president_name ? (
          <div className="flex items-center gap-1.5">
            <UserRound className="size-3.5 shrink-0" aria-hidden />
            <dt className="sr-only">Président·e</dt>
            <dd className="truncate">
              {p.president_name}
              {p.president_sex === "F" ? <span className="ml-1 font-bold text-[#8a5a00]">· F</span> : null}
            </dd>
          </div>
        ) : null}
        <div className={cn("flex items-center gap-1.5", p.do_not_contact && "text-danger")}>
          {p.do_not_contact ? <PhoneOff className="size-3.5 shrink-0" aria-hidden /> : <Phone className="size-3.5 shrink-0" aria-hidden />}
          <dt className="sr-only">Téléphone</dt>
          <dd className="tabular truncate font-mono">
            {p.do_not_contact ? "Ne pas appeler" : p.phone ? formatPhone(p.phone) : "Sans numéro"}
          </dd>
        </div>
      </dl>
      {p.next_action_on || p.next_action ? (
        <p
          className={cn(
            "mt-2.5 flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-semibold",
            due ? "bg-warning-bg text-[#8a5a00]" : "bg-surface text-ink",
          )}
        >
          <CalendarClock className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">
            {p.next_action_on ? formatDate(p.next_action_on) : ""}
            {p.next_action_on && p.next_action ? " · " : ""}
            {p.next_action}
          </span>
        </p>
      ) : null}
      {/* Déplacer sans glisser : clavier, écran tactile. Au-dessus du lien de la carte. */}
      <label className="relative z-10 mt-2.5 flex items-center gap-2 border-t border-line pt-2 text-[11px] text-muted">
        <span className="shrink-0">Étape</span>
        <select
          value={p.stage}
          onChange={(e) => onMove(e.currentTarget.value as StageKey)}
          className="h-7 min-w-0 flex-1 cursor-pointer rounded-lg border border-line bg-surface px-1.5 text-[11px] font-semibold text-ink focus:border-leaf focus:outline-none"
          aria-label={`Étape de ${p.name}`}
        >
          {STAGES.map((s) => (
            <option key={s.key} value={s.key} disabled={s.key === "opened" && !p.organization_id}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
    </li>
  );
}
