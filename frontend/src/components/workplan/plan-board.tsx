"use client";

import { CircleCheck, Scale } from "lucide-react";
import { useMemo, useState, useTransition } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { components } from "@/lib/api/schema";
import { cn } from "@/lib/utils";
import { KIND_LABELS, cropColor, dayLabel, formatDays } from "@/lib/workplan";

import { applyPlan } from "@/lib/workplan-actions";

type Plan = components["schemas"]["Plan"];
type Person = { id: string; first_name: string; last_name: string };
type Side = "a" | "b";

function initials(p?: Person) {
  return p ? `${p.first_name[0] ?? ""}${p.last_name[0] ?? ""}`.toUpperCase() : "?";
}

/** Grille cultures × travaux : chaque case revient à A ou à B ; la charge est recalculée. */
export function PlanBoard({ plan, team, preferA }: { plan: Plan; team: Person[]; preferA?: string }) {
  const guess = (name: string) => team.find((p) => p.first_name.toLowerCase().startsWith(name))?.id;
  const firstA =
    (preferA && team.some((p) => p.id === preferA) ? preferA : undefined) ?? guess("d") ?? team[0]?.id ?? "";
  const firstB = [guess("i"), ...team.map((p) => p.id)].find((id) => id && id !== firstA) ?? "";
  const [a, setA] = useState(firstA);
  const [b, setB] = useState(firstB);
  const [sides, setSides] = useState<Record<string, Side>>(() =>
    Object.fromEntries(plan.lines.map((l) => [`${l.crop}:${l.kind}`, l.side as Side])),
  );
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ tone: "danger" | "info"; text: string } | null>(null);

  const crops = [...new Map(plan.lines.map((l) => [l.crop, l.crop_name])).entries()];
  const kinds = [...new Map(plan.lines.map((l) => [l.kind, l])).values()];
  const people: Record<Side, Person | undefined> = { a: team.find((p) => p.id === a), b: team.find((p) => p.id === b) };
  const open = plan.lines.filter((l) => !l.assigned_to);
  const done = plan.lines.length - open.length;

  const load = useMemo(() => {
    const total = { a: 0, b: 0 };
    for (const l of open) total[sides[`${l.crop}:${l.kind}`] ?? "a"] += Number(l.effort_days);
    return total;
  }, [open, sides]);
  const sum = load.a + load.b || 1;
  const balanced = Math.abs(load.a - load.b) < 0.01;

  function submit() {
    if (!a || !b || a === b) {
      setMessage({ tone: "danger", text: "Choisissez deux personnes différentes." });
      return;
    }
    const assignments = open.map((l) => ({
      crop: l.crop,
      kind: l.kind,
      assignee: sides[`${l.crop}:${l.kind}`] === "a" ? a : b,
    }));
    startTransition(async () => {
      const r = await applyPlan(assignments, false);
      if (r.status === "error") setMessage({ tone: "danger", text: r.message ?? "Le plan n'a pas été attribué." });
      else
        setMessage({
          tone: "info",
          text: `${r.result?.created ?? 0} tâches attribuées. Chacun est prévenu et les voit dans son programme.`,
        });
    });
  }

  if (team.length < 2)
    return (
      <Card className="rounded-2xl p-6 text-[14px] text-muted">
        Il faut au moins deux agronomes dans l&apos;équipe PEST AI. Créez d&apos;abord leurs comptes
        (Utilisateurs et accès › Agronomes et spécialités), puis revenez ici.
      </Card>
    );

  return (
    <div className="space-y-5">
      <Card className="rounded-2xl p-5">
        <div className="grid gap-4 md:grid-cols-2">
          {(["a", "b"] as const).map((side) => (
            <label key={side} className="block">
              <span className="flex items-center gap-2 text-[13px] font-semibold">
                <span className={cn("grid size-6 place-items-center rounded-full text-[11px] font-bold", side === "a" ? "bg-forest text-white" : "bg-gold text-deep")}>
                  {side.toUpperCase()}
                </span>
                Personne {side.toUpperCase()}
              </span>
              <select
                value={side === "a" ? a : b}
                onChange={(e) => (side === "a" ? setA : setB)(e.currentTarget.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-line-strong bg-canvas px-3 text-[14px] focus:border-brand-600 focus:outline-none"
              >
                {team.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.first_name} {p.last_name}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <div className="mt-5">
          <div className="flex items-center justify-between text-[13px] font-semibold">
            <span>
              {people.a?.first_name ?? "A"} · {formatDays(load.a)}
            </span>
            <span className={cn("inline-flex items-center gap-1.5", balanced ? "text-success" : "text-[#8a5a00]")}>
              <Scale className="size-4" aria-hidden />
              {balanced ? "50 / 50" : `Écart ${formatDays(Math.abs(load.a - load.b))}`}
            </span>
            <span>
              {formatDays(load.b)} · {people.b?.first_name ?? "B"}
            </span>
          </div>
          <div className="mt-2 flex h-3 overflow-hidden rounded-full bg-subtle">
            <span className="h-full bg-forest transition-[width]" style={{ width: `${(load.a / sum) * 100}%` }} />
            <span className="h-full bg-gold transition-[width]" style={{ width: `${(load.b / sum) * 100}%` }} />
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line bg-surface text-[12px] text-muted">
                <th className="px-4 py-3 font-semibold">Culture</th>
                {kinds.map((k) => (
                  <th key={k.kind} className="px-2 py-3 font-semibold">
                    <span className="block text-ink">{KIND_LABELS[k.kind]}</span>
                    <span className="block font-normal">
                      {dayLabel(k.start_on, { day: "numeric", month: "short" })} → {dayLabel(k.due_on, { day: "numeric", month: "short" })}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {crops.map(([code, name]) => (
                <tr key={code} className="border-b border-line last:border-0">
                  <th scope="row" className="px-4 py-3">
                    <span className="flex items-center gap-2 text-[14px] font-semibold">
                      <span className={cn("size-3 rounded", cropColor(code).dot)} aria-hidden />
                      {name}
                    </span>
                  </th>
                  {kinds.map((k) => {
                    const line = plan.lines.find((l) => l.crop === code && l.kind === k.kind);
                    if (!line) return <td key={k.kind} />;
                    const key = `${code}:${k.kind}`;
                    if (line.assigned_to)
                      return (
                        <td key={k.kind} className="px-2 py-2">
                          <span className="flex h-12 items-center justify-center gap-1.5 rounded-xl bg-subtle text-[12px] font-semibold text-muted" title="Déjà attribuée">
                            <CircleCheck className="size-4" aria-hidden />
                            {line.assigned_to.first_name}
                          </span>
                        </td>
                      );
                    const side: Side = sides[key] ?? "a";
                    return (
                      <td key={k.kind} className="px-2 py-2">
                        <button
                          type="button"
                          onClick={() => setSides((s) => ({ ...s, [key]: s[key] === "a" ? "b" : "a" }))}
                          className={cn(
                            "flex h-12 w-full items-center justify-between gap-2 rounded-xl px-3 text-left text-[12px] font-bold transition-colors",
                            side === "a" ? "bg-forest text-white hover:bg-brand-700" : "bg-gold text-deep hover:bg-[#f0b52a]",
                          )}
                          aria-label={`${name}, ${KIND_LABELS[k.kind]} : confié à ${people[side]?.first_name ?? side.toUpperCase()}. Cliquer pour changer.`}
                        >
                          <span>{initials(people[side])}</span>
                          <span className="tabular font-mono font-semibold opacity-90">{formatDays(line.effort_days)}</span>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-muted">
          {done ? `${done} ligne${done > 1 ? "s" : ""} déjà attribuée${done > 1 ? "s" : ""}. ` : ""}
          {open.length} tâche{open.length > 1 ? "s" : ""} à attribuer. Chacun est prévenu et reçoit des rappels.
        </p>
        <Button type="button" variant="gold" size="lg" disabled={pending || !open.length} onClick={submit}>
          {pending ? "Attribution…" : `Attribuer ${open.length} tâches`}
        </Button>
      </div>
      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
    </div>
  );
}
