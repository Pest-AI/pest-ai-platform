"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleCheck, Plus, UserCog } from "lucide-react";
import { useActionState, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { FormSurface } from "@/components/form-surface";
import { Button } from "@/components/ui/button";
import {
  ChosenPerson,
  type FoundPerson,
  PersonSearch,
} from "@/components/person-search";
import { PhoneField } from "@/components/phone-field";
import { toInternationalPhone } from "@/lib/phone";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ORGANIZATION_TYPE_LABELS } from "@/lib/spaces";

import { ActivationCodePanel } from "@/app/equipe/activation-code";

import {
  type AdminResult,
  type DesignateState,
  type OrgFormState,
  createOrganization,
  designateAdmin,
} from "./actions";

const SELECT =
  "h-11 w-full rounded-lg border border-field bg-canvas px-3 text-[15px] text-ink focus:border-brand-800 focus:outline-none focus:ring-3 focus:ring-gold/35";

function AdminFields({ values }: { values?: Record<string, string> }) {
  return (
    <>
      <div className="space-y-1.5">
        <Label htmlFor="admin_phone">Numéro de téléphone</Label>
        <PhoneField
          id="admin_phone"
          name="admin_phone"
          countryName="admin_phone_country"
          defaultValue={
            values?.admin_phone
              ? toInternationalPhone(
                  values.admin_phone,
                  values.admin_phone_country || "SN",
                )
              : undefined
          }
          autoComplete="off"
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="admin_first_name">Prénom</Label>
          <Input
            id="admin_first_name"
            name="admin_first_name"
            autoComplete="off"
            defaultValue={values?.admin_first_name}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="admin_last_name">Nom</Label>
          <Input
            id="admin_last_name"
            name="admin_last_name"
            autoComplete="off"
            defaultValue={values?.admin_last_name}
          />
        </div>
      </div>
      <p className="-mt-2 text-[12px] text-muted">
        Prénom et nom sont nécessaires si la personne n&apos;a pas encore de
        compte. Votre propre numéro fonctionne aussi.
      </p>
      <div className="space-y-1.5">
        <Label htmlFor="admin_email">E-mail</Label>
        <Input
          id="admin_email"
          name="admin_email"
          type="email"
          autoComplete="off"
          defaultValue={values?.admin_email}
        />
        <p className="text-[12px] text-muted">
          Obligatoire pour une ONG : l&apos;invitation part par e-mail et la
          personne se connecte avec cette adresse.
        </p>
      </div>
    </>
  );
}

function AdminOutcome({
  admin,
  organization,
}: {
  admin: AdminResult;
  organization: string;
}) {
  return (
    <div className="space-y-3">
      <p className="text-[13px] text-muted">
        <span className="font-medium text-ink">{admin.name}</span> est invité
        comme administrateur.{" "}
        {admin.code
          ? "Il doit activer son compte avec ce code, se connecter, puis accepter l'invitation."
          : "Il voit l'invitation à sa prochaine connexion, sur la page de choix de l'espace."}
      </p>
      {admin.code ? (
        <ActivationCodePanel
          code={admin.code}
          firstName={admin.name.split(" ")[0] ?? ""}
          phone={admin.phone}
          organization={organization}
          emailedTo={admin.emailedTo}
        />
      ) : null}
    </div>
  );
}

export type AgronomistOption = { id: string; name: string };

function CreateForm({
  onDone,
  agronomists,
}: {
  onDone: () => void;
  agronomists: AgronomistOption[];
}) {
  const [state, action, pending] = useActionState<OrgFormState, FormData>(
    createOrganization,
    { status: "idle" },
  );

  if (state.status === "done") {
    return (
      <div className="space-y-4 px-6 py-5">
        <div className="flex items-start gap-3">
          <CircleCheck
            className="mt-0.5 size-5 shrink-0 text-success"
            aria-hidden
          />
          <p className="font-medium">« {state.organization} » est créée.</p>
        </div>
        {state.adminError ? (
          <Alert>Administrateur non désigné : {state.adminError}</Alert>
        ) : null}
        {state.admin ? (
          <AdminOutcome admin={state.admin} organization={state.organization} />
        ) : null}
        <div className="flex justify-end">
          <Button type="button" onClick={onDone}>
            Terminé
          </Button>
        </div>
      </div>
    );
  }

  const v = state.status === "error" ? state.values : undefined;
  return (
    <form
      action={action}
      key={state.status === "error" ? state.message : "vierge"}
    >
      <div className="max-h-[65vh] space-y-4 overflow-y-auto px-6 py-5">
        {state.status === "error" ? <Alert>{state.message}</Alert> : null}
        <div className="space-y-1.5">
          <Label htmlFor="name">Nom de l&apos;organisation</Label>
          <Input
            id="name"
            name="name"
            placeholder="Coopérative agricole de Ross Béthio"
            defaultValue={v?.name}
            required
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="short_name">Nom court (facultatif)</Label>
            <Input
              id="short_name"
              name="short_name"
              placeholder="Ross Béthio"
              defaultValue={v?.short_name}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="organization_type">Type</Label>
            <select
              id="organization_type"
              name="organization_type"
              defaultValue={v?.organization_type || "cooperative"}
              className={SELECT}
            >
              {Object.entries(ORGANIZATION_TYPE_LABELS)
                .filter(([k]) => k !== "pest_ai")
                .map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
            </select>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="member_number_prefix">
            Préfixe des numéros d&apos;adhérent (facultatif)
          </Label>
          <Input
            id="member_number_prefix"
            name="member_number_prefix"
            placeholder="ex. CARB — sinon déduit du nom court"
            maxLength={12}
            className="font-mono uppercase"
            defaultValue={v?.member_number_prefix}
          />
          <p className="text-[12px] text-muted">
            Numéros proposés aux agents : PRÉFIXE-000001, PRÉFIXE-000002…
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="status">Statut</Label>
          <select
            id="status"
            name="status"
            defaultValue={v?.status || "active"}
            className={SELECT}
          >
            <option value="active">
              Active : ses membres peuvent se connecter
            </option>
            <option value="pending">En attente : à activer plus tard</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="lead_agronomist">
            Agronome référent (facultatif)
          </Label>
          <select
            id="lead_agronomist"
            name="lead_agronomist"
            defaultValue={v?.lead_agronomist ?? ""}
            className={SELECT}
          >
            <option value="">Aucun pour l&apos;instant</option>
            {agronomists.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <p className="text-[12px] text-muted">
            Il reçoit les demandes de diagnostic de l&apos;organisation et
            l&apos;accès à ses parcelles et fiches. Modifiable ensuite dans
            Agronomes → Spécialités.
          </p>
        </div>
        <fieldset className="space-y-4 rounded-lg border border-line p-4">
          <legend className="px-1 text-[13px] font-medium">
            Administrateur (facultatif)
          </legend>
          <AdminFields values={v} />
        </fieldset>
      </div>
      <div className="flex justify-end gap-2 border-t border-line bg-surface px-6 py-4">
        <Button type="button" variant="secondary" onClick={onDone}>
          Annuler
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Création…" : "Créer l'organisation"}
        </Button>
      </div>
    </form>
  );
}

export function CreateOrganizationDialog({
  agronomists,
  page,
  href,
}: {
  agronomists: AgronomistOption[];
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
            Nouvelle organisation
          </Link>
        </Button>
      ) : (
        <Button onClick={() => setOpen(true)}>
          <Plus aria-hidden />
          Nouvelle organisation
        </Button>
      )}
      <FormSurface
        page={Boolean(page)}
        open={open || Boolean(page)}
        onClose={close}
        title="Nouvelle organisation"
        description="Coopérative, ONG ou programme inscrit sur PEST AI OS."
      >
        <CreateForm key={round} onDone={close} agronomists={agronomists} />
      </FormSurface>
    </>
  );
}

function DesignateForm({
  organizationId,
  organization,
  onDone,
}: {
  organizationId: string;
  organization: string;
  onDone: () => void;
}) {
  const [state, action, pending] = useActionState<DesignateState, FormData>(
    designateAdmin,
    { status: "idle" },
  );
  // Lot 24C : chercher d'abord une personne inscrite.
  const [chosen, setChosen] = useState<FoundPerson | null>(null);
  const [creating, setCreating] = useState(false);
  if (state.status === "done") {
    return (
      <div className="space-y-4 px-6 py-5">
        <AdminOutcome admin={state.admin} organization={organization} />
        <div className="flex justify-end">
          <Button type="button" onClick={onDone}>
            Terminé
          </Button>
        </div>
      </div>
    );
  }
  const v = state.status === "error" ? state.values : undefined;
  return (
    <form
      action={action}
      key={state.status === "error" ? state.message : "vierge"}
    >
      <input type="hidden" name="organization_id" value={organizationId} />
      <div className="space-y-4 px-6 py-5">
        {state.status === "error" ? <Alert>{state.message}</Alert> : null}
        {chosen ? (
          <>
            <ChosenPerson person={chosen} onChange={() => setChosen(null)} />
            <input
              type="hidden"
              name="admin_phone"
              value={chosen.phone_number}
            />
            <input
              type="hidden"
              name="admin_first_name"
              value={chosen.first_name}
            />
            <input
              type="hidden"
              name="admin_last_name"
              value={chosen.last_name}
            />
            {chosen.email ? (
              <input type="hidden" name="admin_email" value={chosen.email} />
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="chosen_admin_email">E-mail</Label>
                <Input
                  id="chosen_admin_email"
                  name="admin_email"
                  type="email"
                  autoComplete="off"
                />
                <p className="text-[12px] text-muted">
                  Obligatoire pour une ONG : l&apos;invitation part par e-mail.
                </p>
              </div>
            )}
          </>
        ) : creating || v ? (
          <>
            <AdminFields values={v} />
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="text-[13px] font-bold text-brand-700 hover:underline"
            >
              Chercher plutôt une personne inscrite
            </button>
          </>
        ) : (
          <PersonSearch onPick={setChosen} onCreate={() => setCreating(true)} />
        )}
      </div>
      <div className="flex justify-end gap-2 border-t border-line bg-surface px-6 py-4">
        <Button type="button" variant="secondary" onClick={onDone}>
          Annuler
        </Button>
        <Button
          type="submit"
          disabled={pending || (!chosen && !creating && !v)}
        >
          {pending ? "Envoi…" : "Désigner l'administrateur"}
        </Button>
      </div>
    </form>
  );
}

export function DesignateAdminDialog({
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
        <Button
          asChild
          variant="ghost"
          size="sm"
          title="Ajouter un administrateur"
        >
          <Link href={href}>
            <UserCog aria-hidden />
            Administrateur
          </Link>
        </Button>
      ) : (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setOpen(true)}
          title="Ajouter un administrateur"
        >
          <UserCog aria-hidden />
          Administrateur
        </Button>
      )}
      <FormSurface
        page={Boolean(page)}
        open={open || Boolean(page)}
        onClose={close}
        title="Ajouter un administrateur"
        description={organization}
      >
        <DesignateForm
          key={round}
          organizationId={organizationId}
          organization={organization}
          onDone={close}
        />
      </FormSurface>
    </>
  );
}
