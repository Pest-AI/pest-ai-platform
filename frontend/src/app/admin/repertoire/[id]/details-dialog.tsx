"use client";

import { Pencil } from "lucide-react";
import { useActionState, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { formatPhone } from "@/lib/phone";
import { type ProspectDetail, SECTORS } from "@/lib/prospects";

import { type ActionState, saveDetails } from "../actions";

const field =
  "mt-1 h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-[14px] focus:border-brand-600 focus:outline-none";

/** Corriger la fiche : nom, président·e, téléphone, localité, membres, capital. */
export function DetailsDialog({ prospect: p }: { prospect: ProspectDetail }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ActionState, FormData>(async (prev, form) => {
    const result = await saveDetails(prev, form);
    if (result.status === "done") setOpen(false);
    return result;
  }, { status: "idle" });

  return (
    <>
      <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)}>
        <Pencil aria-hidden />
        Modifier
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Modifier la fiche"
        description="Corrigez ce que l'équipe a appris sur le terrain. Chaque modification est notée au journal."
        className="max-w-2xl"
      >
        <form action={action} className="grid gap-4 px-6 py-5 sm:grid-cols-2">
          <input type="hidden" name="id" value={p.id} />
          <label className="block sm:col-span-2">
            <span className="text-[13px] font-semibold">Nom de la coopérative</span>
            <input name="name" required defaultValue={p.name} className={field} />
          </label>
          <label className="block">
            <span className="text-[13px] font-semibold">Filière</span>
            <select name="sector" defaultValue={p.sector} className={field}>
              {SECTORS.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[13px] font-semibold">Membres</span>
            <input name="members_count" type="number" min={0} step={1} defaultValue={p.members_count ?? ""} className={field} />
          </label>
          <label className="block">
            <span className="text-[13px] font-semibold">Président·e</span>
            <input name="president_name" defaultValue={p.president_name} className={field} />
          </label>
          <label className="block">
            <span className="text-[13px] font-semibold">Sexe</span>
            <select name="president_sex" defaultValue={p.president_sex ?? ""} className={field}>
              <option value="">Non indiqué</option>
              <option value="F">Femme</option>
              <option value="M">Homme</option>
            </select>
          </label>
          <label className="block">
            <span className="text-[13px] font-semibold">Téléphone</span>
            <input name="phone" type="tel" defaultValue={p.phone ? formatPhone(p.phone) : ""} placeholder="77 123 45 67" className={field} />
          </label>
          <label className="block">
            <span className="text-[13px] font-semibold">Capital (F CFA)</span>
            <input name="capital_fcfa" inputMode="numeric" defaultValue={p.capital_fcfa ?? ""} className={field} />
          </label>
          <label className="block">
            <span className="text-[13px] font-semibold">Commune ou village</span>
            <input name="commune_name" defaultValue={p.commune_name} className={field} />
          </label>
          <label className="block">
            <span className="text-[13px] font-semibold">Département</span>
            <input name="department_name" defaultValue={p.department_name} className={field} />
          </label>
          <label className="block sm:col-span-2">
            <span className="text-[13px] font-semibold">Siège</span>
            <input name="address" defaultValue={p.address} className={field} />
          </label>
          {state.status === "error" ? (
            <Alert tone="danger" className="sm:col-span-2">
              {state.message}
            </Alert>
          ) : null}
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Enregistrement…" : "Enregistrer"}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
