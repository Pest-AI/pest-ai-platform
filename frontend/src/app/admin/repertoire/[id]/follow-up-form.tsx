"use client";

import { useActionState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { ProspectDetail } from "@/lib/prospects";

import { type ActionState, saveFollowUp } from "../actions";

const field =
  "mt-1 h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-[14px] focus:border-brand-600 focus:outline-none";

/** Responsable, prochaine action et « ne plus appeler ». */
export function FollowUpForm({
  prospect: p,
  team,
}: {
  prospect: ProspectDetail;
  team: { id: string; first_name: string; last_name: string }[];
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveFollowUp, { status: "idle" });
  return (
    <form action={action} className="mt-3 space-y-3">
      <input type="hidden" name="id" value={p.id} />
      <label className="block">
        <span className="text-[12px] font-semibold text-muted">Suivie par</span>
        <select name="owner" defaultValue={p.owner?.id ?? ""} className={field}>
          <option value="">Personne pour l&apos;instant</option>
          {team.map((t) => (
            <option key={t.id} value={t.id}>
              {t.first_name} {t.last_name}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="text-[12px] font-semibold text-muted">Prochaine action</span>
        <input
          name="next_action"
          defaultValue={p.next_action}
          maxLength={200}
          placeholder="Rappeler après la récolte, fixer la démonstration…"
          className={field}
        />
      </label>
      <label className="block">
        <span className="text-[12px] font-semibold text-muted">Pour le</span>
        <input type="date" name="next_action_on" defaultValue={p.next_action_on ?? ""} className={field} />
      </label>
      <label className="flex items-start gap-2.5 rounded-xl bg-surface px-3 py-2.5 text-[13px]">
        <input type="checkbox" name="do_not_contact" defaultChecked={p.do_not_contact} className="mt-0.5 size-4 accent-[#c0392b]" />
        <span>
          <span className="font-semibold">Ne plus appeler</span>
          <span className="block text-[12px] text-muted">Refus, ou contact à mettre à jour.</span>
        </span>
      </label>
      <Button type="submit" variant="secondary" className="w-full" disabled={pending}>
        {pending ? "Enregistrement…" : "Enregistrer le suivi"}
      </Button>
      {state.status === "error" ? <Alert tone="danger">{state.message}</Alert> : null}
      {state.status === "done" ? (
        <p role="status" className="text-center text-[13px] font-semibold text-success">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
