"use client";

import Link from "next/link";
import { CircleCheck } from "lucide-react";
import { useActionState, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { type ProgrammeState, applyProgramme } from "@/lib/workplan-actions";

/** Lot 47 : programmes de lancement 2027 (mêmes codes que l'API). */
const PROGRAMMES = [
  {
    code: "science",
    label: "Agronomie et science",
    text: "Riz d'abord (campagne type de contre-saison chaude vers le 15 janvier), puis maïs et tomate ; relecture de l'oignon et du piment.",
  },
  {
    code: "operations",
    label: "Opérations terrain",
    text: "Avec vous : coopératives pilotes, rendez-vous, agents terrain, enrôlement, point du lundi ; puis oignon et piment ; relecture du riz, du maïs et de la tomate.",
  },
] as const;

/** Confier le programme de lancement à un agronome de l'équipe PEST AI déjà créé. */
export function ProgrammeDialog({ userId, name }: { userId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ProgrammeState, FormData>(applyProgramme, {
    status: "idle",
  });
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        Programme
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`Programme de lancement de ${name}`}
        description="Ses tâches commencent le 2 janvier 2027. Les tâches en binôme apparaissent aussi dans votre agenda."
      >
        {state.status === "done" ? (
          <div className="space-y-4 px-6 py-5">
            <p className="flex items-start gap-3">
              <CircleCheck className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
              <span>
                {state.created} tâche{state.created > 1 ? "s" : ""} confiée{state.created > 1 ? "s" : ""}.
                {state.skipped ? ` ${state.skipped} déjà en place, laissée${state.skipped > 1 ? "s" : ""} telle${state.skipped > 1 ? "s" : ""} quelle${state.skipped > 1 ? "s" : ""}.` : ""}
              </span>
            </p>
            <div className="flex justify-end gap-2">
              <Button asChild variant="secondary">
                <Link href={`/admin/programme?personne=${userId}`}>Voir son agenda</Link>
              </Button>
              <Button type="button" onClick={() => setOpen(false)}>
                Terminé
              </Button>
            </div>
          </div>
        ) : (
          <form action={action}>
            <input type="hidden" name="person" value={userId} />
            <div className="space-y-3 px-6 py-5">
              {state.status === "error" ? <Alert>{state.message}</Alert> : null}
              {PROGRAMMES.map((p) => (
                <label
                  key={p.code}
                  className="flex cursor-pointer items-start gap-3 rounded-xl border border-line px-4 py-3 has-[:checked]:border-gold has-[:checked]:bg-warning-bg"
                >
                  <input type="radio" name="programme" value={p.code} required className="mt-1 accent-forest" />
                  <span>
                    <span className="block text-[14px] font-semibold">{p.label}</span>
                    <span className="block text-[13px] text-muted">{p.text}</span>
                  </span>
                </label>
              ))}
              <p className="text-[12px] text-muted">
                Rejouer un programme ne crée que ce qui manque ; une culture déjà confiée à quelqu&apos;un d&apos;autre reste à sa personne.
              </p>
            </div>
            <div className="flex justify-end gap-2 border-t border-line bg-surface px-6 py-4">
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "Création…" : "Confier le programme"}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
