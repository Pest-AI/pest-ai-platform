"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRightLeft, FileUp, FileText, History, PenLine, Plus, XCircle } from "lucide-react";
import { useActionState, useRef, useState, useTransition } from "react";

import {
  LimitFields,
  type ServiceOption,
} from "@/app/admin/offres/offer-dialog";
import { SELECT } from "@/lib/offers";
import { Alert } from "@/components/ui/alert";
import { FormSurface } from "@/components/form-surface";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";

import {
  type FormState,
  amendContract,
  attachDocument,
  cancelContract,
  changeOffer,
  signContract,
} from "./actions";

export type OfferOption = {
  id: string;
  name: string;
  duration_seasons?: number | null;
  max_producers?: number | null;
  max_agents?: number | null;
  max_hectares?: string | null;
  coop_can_add_producers?: boolean;
  services?: string[];
  price_fcfa?: number | null;
  billing_period?: string;
};

/** Signer un contrat : l'offre choisie préremplit limites et services, ajustables. */
export function SignContractDialog({
  organization,
  organizationName,
  offers,
  services,
  page,
  href,
}: {
  organization: string;
  organizationName: string;
  offers: OfferOption[];
  services: ServiceOption[];
  /** Lot 35 : formulaire en page entière ; retour à `back` après enregistrement ou Annuler. */
  page?: { back: string };
  /** Lot 35 : le bouton mène à la page du formulaire au lieu d'ouvrir une fenêtre. */
  href?: string;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const close = () => {
    if (page) {
      router.push(page.back);
      router.refresh();
    } else setOpen(false);
  };
  const [offerId, setOfferId] = useState(offers[0]?.id ?? "");
  const [state, action, pending] = useActionState<FormState, FormData>(
    async (prev: FormState, form: FormData) => {
      const result = await signContract(prev, form);
      if (result.status === "done") close();
      return result;
    },
    { status: "idle" },
  );
  const offer = offers.find((o) => o.id === offerId);
  const today = new Date().toISOString().slice(0, 10);
  return (
    <>
      {page ? null : href ? (
        <Button asChild size="sm">
          <Link href={href}>
            <Plus aria-hidden />
            Signer un contrat
          </Link>
        </Button>
      ) : (
        <Button
          size="sm"
          onClick={() => setOpen(true)}
          disabled={!offers.length}
        >
          <Plus aria-hidden />
          Signer un contrat
        </Button>
      )}
      <FormSurface
        page={Boolean(page)}
        open={open || Boolean(page)}
        onClose={close}
        title={`Contrat avec ${organizationName}`}
        description="Les conditions de l'offre sont recopiées dans le contrat ; vous pouvez les ajuster pour cette coopérative."
      >
        <form action={action} className="space-y-4 px-6 py-5">
          <input type="hidden" name="organization" value={organization} />
          <div className="space-y-1.5">
            <Label htmlFor="offer">Offre</Label>
            <select
              id="offer"
              name="offer"
              value={offerId}
              onChange={(e) => setOfferId(e.target.value)}
              className={SELECT}
            >
              {offers.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                  {o.duration_seasons
                    ? ` · ${o.duration_seasons} saison${o.duration_seasons > 1 ? "s" : ""}`
                    : ""}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="start_date">Début</Label>
              <Input
                id="start_date"
                name="start_date"
                type="date"
                defaultValue={today}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="end_date">Fin</Label>
              <Input id="end_date" name="end_date" type="date" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="signed_on">Signé le</Label>
              <Input id="signed_on" name="signed_on" type="date" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="signatory">Signataire (nom, fonction)</Label>
              <Input
                id="signatory"
                name="signatory"
                placeholder="Président du conseil d'administration"
              />
            </div>
          </div>
          <div key={offerId} className="space-y-4">
            <LimitFields values={offer} services={services} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="notes">Notes</Label>
            <Input id="notes" name="notes" />
          </div>
          {state.status === "error" ? (
            <Alert tone="danger">{state.message}</Alert>
          ) : null}
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button type="button" variant="ghost" onClick={close}>
              Annuler
            </Button>
            <Button type="submit" disabled={pending}>
              Signer le contrat
            </Button>
          </div>
        </form>
      </FormSurface>
    </>
  );
}

export type ContractValues = Omit<OfferOption, "name"> & {
  id: string;
  offer: string;
  offer_name: string;
  start_date: string;
  end_date?: string | null;
  status: string;
};

/** Modifier un contrat signé : ajouter ou retirer des services, changer limites et dates. */
export function AmendContractDialog({
  contract,
  services,
}: {
  contract: ContractValues;
  services: ServiceOption[];
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<FormState, FormData>(
    async (prev: FormState, form: FormData) => {
      const result = await amendContract(prev, form);
      if (result.status === "done") setOpen(false);
      return result;
    },
    { status: "idle" },
  );
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
        <PenLine aria-hidden />
        Modifier
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`Modifier le contrat ${contract.offer_name}`}
        description="Ajoutez ou retirez des services, changez les limites ou les dates. La formule reste la même ; chaque modification est inscrite à l'historique du contrat."
      >
        <form action={action} className="space-y-4 px-6 py-5">
          <input type="hidden" name="id" value={contract.id} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="amend_start">Début</Label>
              <Input
                id="amend_start"
                name="start_date"
                type="date"
                defaultValue={contract.start_date}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="amend_end">Fin</Label>
              <Input
                id="amend_end"
                name="end_date"
                type="date"
                defaultValue={contract.end_date ?? ""}
              />
            </div>
          </div>
          <LimitFields values={contract} services={services} />
          <div className="space-y-1.5">
            <Label htmlFor="amend_note">Motif (gardé dans l&apos;historique)</Label>
            <Input
              id="amend_note"
              name="note"
              placeholder="Par exemple : SMS ajoutés à la demande du président"
            />
          </div>
          {state.status === "error" ? (
            <Alert tone="danger">{state.message}</Alert>
          ) : null}
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Fermer
            </Button>
            <Button type="submit" disabled={pending}>
              Enregistrer
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

/** Changer de formule : la nouvelle offre préremplit limites et services, ajustables. */
export function ChangeOfferDialog({
  contract,
  offers,
  services,
}: {
  contract: ContractValues;
  offers: OfferOption[];
  services: ServiceOption[];
}) {
  const [open, setOpen] = useState(false);
  const choices = offers.filter((o) => o.id !== contract.offer);
  const [offerId, setOfferId] = useState(choices[0]?.id ?? "");
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = contract.start_date > today;
  const [effective, setEffective] = useState(upcoming ? contract.start_date : today);
  const [state, action, pending] = useActionState<FormState, FormData>(
    async (prev: FormState, form: FormData) => {
      const result = await changeOffer(prev, form);
      if (result.status === "done") setOpen(false);
      return result;
    },
    { status: "idle" },
  );
  const offer = choices.find((o) => o.id === offerId);
  const inPlace = effective === contract.start_date;
  const dayBefore = (() => {
    const d = new Date(`${effective}T12:00:00`);
    d.setDate(d.getDate() - 1);
    return d.toLocaleDateString("fr-FR");
  })();
  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => setOpen(true)}
        disabled={!choices.length}
      >
        <ArrowRightLeft aria-hidden />
        Changer de formule
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`Changer de formule (${contract.offer_name} aujourd'hui)`}
        description="Les limites et les services viennent de la nouvelle formule ; vous pouvez les ajuster pour cette coopérative."
      >
        <form action={action} className="space-y-4 px-6 py-5">
          <input type="hidden" name="id" value={contract.id} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="new_offer">Nouvelle formule</Label>
              <select
                id="new_offer"
                name="offer"
                value={offerId}
                onChange={(e) => setOfferId(e.target.value)}
                className={SELECT}
              >
                {choices.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="effective_date">À partir du</Label>
              <Input
                id="effective_date"
                name="effective_date"
                type="date"
                value={effective}
                min={contract.start_date}
                max={contract.end_date ?? undefined}
                onChange={(e) => setEffective(e.target.value)}
                required
              />
            </div>
          </div>
          <Alert tone="info">
            {inPlace
              ? "Le contrat n'a pas encore commencé : sa formule change directement."
              : `Le contrat ${contract.offer_name} s'arrête le ${dayBefore}. Un nouveau contrat ${offer?.name ?? ""} prend le relais${contract.end_date ? ` jusqu'au ${new Date(`${contract.end_date}T12:00:00`).toLocaleDateString("fr-FR")}` : ""}, avec le même signataire. Les campagnes qui commencent à partir de cette date le suivent ; la campagne en cours reste couverte.`}
          </Alert>
          <div key={offerId} className="space-y-4">
            <LimitFields values={offer} services={services} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="switch_note">Motif (gardé dans l&apos;historique)</Label>
            <Input
              id="switch_note"
              name="note"
              placeholder="Par exemple : passage au Standard pour la contre-saison"
            />
          </div>
          {state.status === "error" ? (
            <Alert tone="danger">{state.message}</Alert>
          ) : null}
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Fermer
            </Button>
            <Button type="submit" disabled={pending || !offerId}>
              Changer de formule
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

export type ChangeRow = {
  id: string;
  kind: string;
  summary: string;
  note?: string;
  created_at: string;
  author: string;
};

/** Historique du contrat : modifications et changements de formule. */
export function ContractHistory({
  changes,
  replaces,
}: {
  changes: ChangeRow[];
  replaces?: string | null;
}) {
  if (!changes.length && !replaces) return null;
  return (
    <details className="mt-3 rounded-xl bg-surface px-3 py-2 text-[13px]">
      <summary className="flex cursor-pointer items-center gap-1.5 font-semibold text-forest">
        <History className="size-4" aria-hidden />
        Historique du contrat
        {changes.length ? ` (${changes.length})` : ""}
      </summary>
      <ul className="mt-2 space-y-2">
        {replaces ? (
          <li className="text-muted">Remplace le contrat {replaces}.</li>
        ) : null}
        {changes.map((c) => (
          <li key={c.id}>
            <p>
              <span className="font-semibold">
                {c.kind === "switch" ? "Changement de formule" : "Modification"}
              </span>{" "}
              · {new Date(c.created_at).toLocaleDateString("fr-FR")}
              {c.author ? ` · ${c.author}` : ""}
            </p>
            <p className="text-muted">{c.summary}</p>
            {c.note ? <p className="italic">« {c.note} »</p> : null}
          </li>
        ))}
      </ul>
    </details>
  );
}

export function CancelContractDialog({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<FormState, FormData>(
    async (prev: FormState, form: FormData) => {
      const result = await cancelContract(prev, form);
      if (result.status === "done") setOpen(false);
      return result;
    },
    { status: "idle" },
  );
  return (
    <>
      <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>
        <XCircle aria-hidden />
        Annuler
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Annuler ce contrat"
        description="Le contrat reste dans l'historique, marqué annulé avec sa raison. Rien n'est supprimé."
      >
        <form action={action} className="space-y-4 px-6 py-5">
          <input type="hidden" name="id" value={id} />
          <div className="space-y-1.5">
            <Label htmlFor="reason">Raison</Label>
            <Input id="reason" name="reason" required />
          </div>
          {state.status === "error" ? (
            <Alert tone="danger">{state.message}</Alert>
          ) : null}
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
            >
              Fermer
            </Button>
            <Button type="submit" variant="danger" disabled={pending}>
              Annuler le contrat
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

/** PDF signé : joindre (8 Mo au plus) ou ouvrir. */
export function ContractDocument({
  id,
  name,
}: {
  id: string;
  name: string | null;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const pick = (file: File | undefined) => {
    if (!file) return;
    if (file.type !== "application/pdf")
      return setError("Choisissez un fichier PDF.");
    if (file.size > 8 * 1024 * 1024)
      return setError("PDF trop lourd (8 Mo au plus).");
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const b64 = String(reader.result).split(",")[1] ?? "";
      start(async () => {
        const r = await attachDocument(id, file.name, b64);
        if (r.status === "error") setError(r.message);
      });
    };
    reader.readAsDataURL(file);
  };
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {name ? (
        <Button asChild size="sm" variant="secondary">
          <a href={`/contrats-pdf/${id}`} target="_blank" rel="noreferrer">
            <FileText aria-hidden />
            Contrat signé
          </a>
        </Button>
      ) : null}
      <input
        ref={input}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={(e) => pick(e.target.files?.[0])}
      />
      <Button
        size="sm"
        variant="ghost"
        disabled={pending}
        onClick={() => input.current?.click()}
      >
        <FileUp aria-hidden />
        {name ? "Remplacer le PDF" : "Joindre le PDF signé"}
      </Button>
      {error ? (
        <span className="w-full text-[12.5px] text-danger">{error}</span>
      ) : null}
    </span>
  );
}
