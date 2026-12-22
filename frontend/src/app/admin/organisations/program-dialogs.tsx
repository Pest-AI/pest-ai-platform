"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleCheck, Plus, UserPlus } from "lucide-react";
import { useActionState, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { FormSurface } from "@/components/form-surface";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  type ProgramFormState,
  type SimpleState,
  createProgram,
  enrolCooperative,
} from "./program-actions";

const SELECT =
  "h-11 w-full rounded-lg border border-field bg-canvas px-3 text-[15px] text-ink focus:border-brand-800 focus:outline-none focus:ring-3 focus:ring-gold/35";

function ProgramForm({
  organizationId,
  onDone,
}: {
  organizationId: string;
  onDone: () => void;
}) {
  const [state, action, pending] = useActionState<ProgramFormState, FormData>(
    createProgram,
    { status: "idle" },
  );
  if (state.status === "done")
    return (
      <div className="space-y-4 px-6 py-5">
        <p className="flex items-center gap-2 text-[15px] font-semibold text-success">
          <CircleCheck className="size-5" aria-hidden />
          Programme « {state.name} » créé.
        </p>
        <p className="text-[14px] text-muted">
          Inscrivez maintenant les coopératives qui y participent.
        </p>
        <div className="flex justify-end">
          <Button type="button" onClick={onDone}>
            Terminé
          </Button>
        </div>
      </div>
    );
  const v = state.status === "error" ? state.values : {};
  return (
    <form action={action}>
      <div className="space-y-4 px-6 py-5">
        <input type="hidden" name="organization_id" value={organizationId} />
        {state.status === "error" ? <Alert>{state.message}</Alert> : null}
        <div className="space-y-1.5">
          <Label htmlFor="program-name">Nom du programme</Label>
          <Input
            id="program-name"
            name="name"
            required
            maxLength={150}
            defaultValue={v.name}
            placeholder="Riz résilient Vallée"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="program-zone">Zone</Label>
          <Input
            id="program-zone"
            name="zone"
            maxLength={200}
            defaultValue={v.zone}
            placeholder="Département de Podor"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="program-start">Début</Label>
            <Input
              id="program-start"
              name="start_date"
              type="date"
              required
              defaultValue={v.start_date}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="program-end">Fin (facultatif)</Label>
            <Input
              id="program-end"
              name="end_date"
              type="date"
              defaultValue={v.end_date}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="program-description">Description (facultatif)</Label>
          <textarea
            id="program-description"
            name="description"
            rows={3}
            defaultValue={v.description}
            className="w-full rounded-lg border border-field bg-canvas px-3 py-2 text-[15px] focus:border-brand-800 focus:ring-3 focus:ring-gold/35 focus:outline-none"
          />
        </div>
        <p className="text-[13px] text-muted">
          L&apos;organisation ne verra que des chiffres agrégés des coopératives
          inscrites, jamais de nom ni de parcelle.
        </p>
      </div>
      <div className="flex justify-end gap-2 border-t border-line bg-surface px-6 py-4">
        <Button type="button" variant="secondary" onClick={onDone}>
          Annuler
        </Button>
        <Button type="submit" disabled={pending}>
          Créer le programme
        </Button>
      </div>
    </form>
  );
}

export function NewProgramDialog({
  organizationId,
  organization,
  page,
  href,
}: {
  organizationId: string;
  organization: string;
  /** Lot 35 : formulaire en page entière ; retour à `back` après enregistrement ou Annuler. */
  page?: { back: string };
  /** Lot 35 : le bouton mène à la page du formulaire au lieu d'ouvrir une fenêtre. */
  href?: string;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const [round, setRound] = useState(0);
  const close = () => {
    if (page) {
      router.push(page.back);
      router.refresh();
      return;
    }
    setOpen(false);
    setRound((r) => r + 1);
  };
  return (
    <>
      {page ? null : href ? (
        <Button asChild>
          <Link href={href}>
            <Plus aria-hidden />
            Nouveau programme
          </Link>
        </Button>
      ) : (
        <Button onClick={() => setOpen(true)}>
          <Plus aria-hidden />
          Nouveau programme
        </Button>
      )}
      <FormSurface
        page={Boolean(page)}
        open={open || Boolean(page)}
        onClose={close}
        title="Nouveau programme"
        description={organization}
      >
        <ProgramForm
          key={round}
          organizationId={organizationId}
          onDone={close}
        />
      </FormSurface>
    </>
  );
}

function EnrolForm({
  organizationId,
  programId,
  cooperatives,
  onDone,
}: {
  organizationId: string;
  programId: string;
  cooperatives: { id: string; name: string }[];
  onDone: () => void;
}) {
  const [state, action, pending] = useActionState<SimpleState, FormData>(
    enrolCooperative,
    { status: "idle" },
  );
  if (state.status === "done")
    return (
      <div className="space-y-4 px-6 py-5">
        <p className="flex items-center gap-2 text-[15px] font-semibold text-success">
          <CircleCheck className="size-5" aria-hidden />
          Coopérative inscrite au programme.
        </p>
        <div className="flex justify-end">
          <Button type="button" onClick={onDone}>
            Terminé
          </Button>
        </div>
      </div>
    );
  return (
    <form action={action}>
      <div className="space-y-4 px-6 py-5">
        <input type="hidden" name="organization_id" value={organizationId} />
        <input type="hidden" name="program_id" value={programId} />
        {state.status === "error" ? <Alert>{state.message}</Alert> : null}
        {cooperatives.length === 0 ? (
          <p className="text-[14px] text-muted">
            Toutes les coopératives actives sont déjà inscrites.
          </p>
        ) : (
          <div className="space-y-1.5">
            <Label htmlFor={`enrol-coop-${programId}`}>
              Coopérative ou union
            </Label>
            <select
              id={`enrol-coop-${programId}`}
              name="cooperative"
              required
              defaultValue=""
              className={SELECT}
            >
              <option value="" disabled>
                Choisir…
              </option>
              {cooperatives.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <p className="text-[13px] text-muted">
          Partage agrégé au départ. Seul l&apos;administrateur de la coopérative
          pourra autoriser le détail.
        </p>
      </div>
      <div className="flex justify-end gap-2 border-t border-line bg-surface px-6 py-4">
        <Button type="button" variant="secondary" onClick={onDone}>
          Annuler
        </Button>
        <Button type="submit" disabled={pending || cooperatives.length === 0}>
          Inscrire
        </Button>
      </div>
    </form>
  );
}

export function EnrolDialog({
  organizationId,
  programId,
  program,
  cooperatives,
  page,
  href,
}: {
  organizationId: string;
  programId: string;
  program: string;
  cooperatives: { id: string; name: string }[];
  /** Lot 35 : formulaire en page entière ; retour à `back` après enregistrement ou Annuler. */
  page?: { back: string };
  /** Lot 35 : le bouton mène à la page du formulaire au lieu d'ouvrir une fenêtre. */
  href?: string;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const [round, setRound] = useState(0);
  const close = () => {
    if (page) {
      router.push(page.back);
      router.refresh();
      return;
    }
    setOpen(false);
    setRound((r) => r + 1);
  };
  return (
    <>
      {page ? null : href ? (
        <Button asChild variant="secondary" size="sm">
          <Link href={href}>
            <UserPlus aria-hidden />
            Inscrire une coopérative
          </Link>
        </Button>
      ) : (
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
          <UserPlus aria-hidden />
          Inscrire une coopérative
        </Button>
      )}
      <FormSurface
        page={Boolean(page)}
        open={open || Boolean(page)}
        onClose={close}
        title="Inscrire une coopérative"
        description={program}
      >
        <EnrolForm
          key={round}
          organizationId={organizationId}
          programId={programId}
          cooperatives={cooperatives}
          onDone={close}
        />
      </FormSurface>
    </>
  );
}
