"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleCheck, Plus } from "lucide-react";
import { useActionState, useState } from "react";

import { ActivationCodePanel } from "@/app/equipe/activation-code";
import {
  ChosenPerson,
  type FoundPerson,
  PersonSearch,
} from "@/components/person-search";
import { PhoneField } from "@/components/phone-field";
import { Alert } from "@/components/ui/alert";
import { FormSurface } from "@/components/form-surface";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { EMPLOYERS } from "@/lib/employers";
import { toInternationalPhone } from "@/lib/phone";
import { terrainUrl } from "@/lib/spaces";

const WEB_URL = "https://app.pestai.africa";

import {
  type AgentActionState,
  type AgentFormState,
  agentAction,
  createAgent,
} from "./actions";

const SELECT =
  "h-11 w-full rounded-lg border border-field bg-canvas px-3 text-[15px] text-ink focus:border-brand-800 focus:outline-none focus:ring-3 focus:ring-gold/35";

export type OrganizationOption = { id: string; name: string };

export type PlatformKind = "agent" | "agronomist";

/** Lot 47 : programmes de lancement 2027 (mêmes codes que l'API). */
const PROGRAMMES = [
  {
    code: "science",
    label: "Agronomie et science (riz, maïs, tomate)",
    title: "Agronome principal, agronomie et science",
  },
  {
    code: "operations",
    label: "Opérations terrain (coopératives, agents ; oignon, piment)",
    title: "Agronome principal, opérations terrain",
  },
] as const;

const WORDING = {
  agent: {
    button: "Nouvel agent",
    title: "Nouvel agent terrain",
    description: "Créé par PEST AI et affecté à une coopérative.",
    organization: "Coopérative d'affectation",
    hint: "Un agent déjà actif peut être affecté à une autre coopérative avec le même numéro.",
    remove: "Retirer l'agent",
    removed: "L'agent n'a plus accès aux données de cette organisation.",
  },
  agronomist: {
    button: "Nouvel agronome",
    title: "Nouvel agronome",
    description:
      "Affecté à PEST AI pour valider les diagnostics, ou à une coopérative pour en suivre le terrain.",
    organization: "Organisation d'affectation",
    hint: "Un agronome déjà actif peut être affecté à une autre organisation avec le même numéro.",
    remove: "Retirer l'agronome",
    removed: "L'agronome n'a plus accès aux données de cette organisation.",
  },
} as const;

/** Message pour un agronome : connexion au Web OS avec son e-mail et le code provisoire. */
export function agronomistMessage(
  firstName: string,
  email: string,
  code: string,
) {
  const link = `${WEB_URL}/activer?mode=email&email=${encodeURIComponent(email)}`;
  return (
    `Bonjour ${firstName}, PEST AI vous a créé un compte d'agronome sur PEST AI OS. ` +
    `Ouvrez ${link}, saisissez le code provisoire ${code} (valable 7 jours), puis choisissez votre mot de passe. ` +
    `Ensuite, connectez-vous avec votre e-mail ${email}.`
  );
}

/** Message d'activation envoyé à l'agent (WhatsApp ou copie). Le lien préremplit son numéro. */
export function agentMessage(
  firstName: string,
  organization: string,
  phone: string,
  code: string,
) {
  const link = `${terrainUrl()}/activer?tel=${encodeURIComponent(phone)}`;
  return (
    `Bonjour ${firstName}, PEST AI vous a créé un compte d'agent terrain pour ${organization}. ` +
    `Ouvrez ${link}, saisissez le code ${code} (valable 7 jours), puis choisissez votre mot de passe.`
  );
}

function CreateForm({
  organizations,
  onDone,
  kind,
}: {
  organizations: OrganizationOption[];
  onDone: () => void;
  kind: PlatformKind;
}) {
  const [state, action, pending] = useActionState<AgentFormState, FormData>(
    createAgent,
    { status: "idle" },
  );
  // Lot 24C : on cherche d'abord une personne inscrite ; « nouvelle personne » ouvre la saisie.
  const [chosen, setChosen] = useState<FoundPerson | null>(null);
  const [creating, setCreating] = useState(false);
  // Lot 47 : fonction, agronome principal et programme de lancement dès la création.
  const [title, setTitle] = useState("");

  if (state.status === "done") {
    const { agent } = state;
    return (
      <div className="space-y-4 px-6 py-5">
        <div className="flex items-start gap-3">
          <CircleCheck
            className="mt-0.5 size-5 shrink-0 text-success"
            aria-hidden
          />
          <p>
            <span className="font-medium">{agent.name}</span> est affecté à{" "}
            {agent.organization}.{" "}
            {agent.code
              ? `Transmettez-lui ce code : il active son compte dans ${kind === "agent" ? "l'application terrain" : "PEST AI OS"}, puis accepte l'affectation.`
              : `Son compte est déjà actif : il voit l'affectation à sa prochaine connexion dans ${kind === "agent" ? "l'application terrain" : "PEST AI OS"}.`}
          </p>
        </div>
        {agent.programmeTasks ? (
          <p className="rounded-xl bg-brand-50 px-4 py-3 text-[14px] font-semibold text-forest">
            {agent.programmeTasks} tâches lui sont confiées à partir du 2
            janvier 2027. Il les trouve dans « Mon agenda » dès sa première
            connexion et reçoit un rappel par e-mail chaque matin où une tâche
            commence.
          </p>
        ) : null}
        {kind === "agronomist" && agent.email ? (
          <p className="text-[14px]">
            Connexion sur PEST AI OS avec l&apos;e-mail{" "}
            <span className="font-semibold">{agent.email}</span>.
          </p>
        ) : null}
        {agent.code ? (
          <ActivationCodePanel
            code={agent.code}
            firstName={agent.firstName}
            phone={agent.phone}
            organization={agent.organization}
            emailedTo={agent.emailed ? agent.email : null}
            message={
              kind === "agent"
                ? agentMessage(
                    agent.firstName,
                    agent.organization,
                    agent.phone,
                    agent.code,
                  )
                : agronomistMessage(agent.firstName, agent.email, agent.code)
            }
          />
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
      <input type="hidden" name="kind" value={kind} />
      <div className="max-h-[65vh] space-y-4 overflow-y-auto px-6 py-5">
        {state.status === "error" ? <Alert>{state.message}</Alert> : null}
        <div className="space-y-1.5">
          <Label htmlFor="organization">{WORDING[kind].organization}</Label>
          <select
            id="organization"
            name="organization"
            defaultValue={v?.organization ?? ""}
            className={SELECT}
            required
          >
            <option value="" disabled>
              Choisir…
            </option>
            {organizations.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="employer">Employeur</Label>
          <select
            id="employer"
            name="employer"
            defaultValue={v?.employer ?? ""}
            className={SELECT}
          >
            <option value="">Non précisé</option>
            {Object.entries(EMPLOYERS).map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
          <p className="text-[12px] text-muted">
            Qui le rémunère : PEST AI ou la coopérative. Dans les deux cas, PEST
            AI l&apos;affecte et le gère depuis la console.
          </p>
        </div>
        <div className="space-y-1.5">
          <p className="text-[14px] font-semibold">Personne</p>
          {chosen ? (
            <>
              <ChosenPerson person={chosen} onChange={() => setChosen(null)} />
              <input
                type="hidden"
                name="phone_number"
                value={chosen.phone_number}
              />
              <input
                type="hidden"
                name="first_name"
                value={chosen.first_name}
              />
              <input type="hidden" name="last_name" value={chosen.last_name} />
            </>
          ) : creating ? (
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="text-[13px] font-bold text-brand-700 hover:underline"
            >
              Chercher plutôt une personne inscrite
            </button>
          ) : (
            <>
              <PersonSearch
                onPick={setChosen}
                onCreate={() => setCreating(true)}
              />
              <p className="text-[12px] text-muted">
                Cherchez d&apos;abord si la personne a déjà un compte, pour ne
                pas la ressaisir.
              </p>
            </>
          )}
        </div>
        {creating && !chosen ? (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="phone_number">Numéro de téléphone</Label>
              <PhoneField
                id="phone_number"
                defaultValue={
                  v?.phone_number
                    ? toInternationalPhone(
                        v.phone_number,
                        v.phone_country || "SN",
                      )
                    : undefined
                }
                autoComplete="off"
                required
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="first_name">Prénom</Label>
                <Input
                  id="first_name"
                  name="first_name"
                  autoComplete="off"
                  defaultValue={v?.first_name}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="last_name">Nom</Label>
                <Input
                  id="last_name"
                  name="last_name"
                  autoComplete="off"
                  defaultValue={v?.last_name}
                />
              </div>
            </div>
            <p className="-mt-2 text-[12px] text-muted">
              Prénom et nom sont nécessaires si la personne n&apos;a pas encore
              de compte. {WORDING[kind].hint}
            </p>
          </>
        ) : null}
        {kind === "agronomist" && (chosen || creating) ? (
          <div className="space-y-1.5">
            <Label htmlFor="email">E-mail de connexion</Label>
            <Input
              key={chosen?.id ?? "nouveau"}
              id="email"
              name="email"
              type="email"
              autoComplete="off"
              defaultValue={chosen?.email || v?.email}
              required
            />
          </div>
        ) : null}
        {kind === "agronomist" && (chosen || creating) ? (
          <fieldset className="space-y-3 rounded-xl border border-line p-4">
            <legend className="px-1 text-[14px] font-semibold">
              Dans l&apos;équipe PEST AI
            </legend>
            <div className="space-y-1.5">
              <Label htmlFor="programme">Programme de lancement</Label>
              <select
                id="programme"
                name="programme"
                defaultValue={v?.programme ?? ""}
                className={SELECT}
                onChange={(e) => {
                  const chosenTitle = PROGRAMMES.find(
                    (p) => p.code === e.target.value,
                  )?.title;
                  if (chosenTitle && !title) setTitle(chosenTitle);
                }}
              >
                <option value="">Aucun pour l&apos;instant</option>
                {PROGRAMMES.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.label}
                  </option>
                ))}
              </select>
              <p className="text-[12px] text-muted">
                Ses tâches commencent le 2 janvier 2027 : chacune détaille les
                étapes, le résultat attendu et la page où travailler. Réservé à
                l&apos;organisation PEST AI.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="title">Fonction</Label>
              <Input
                id="title"
                name="title"
                autoComplete="off"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Agronome principal, opérations terrain"
              />
            </div>
            <label className="flex items-start gap-2 text-[14px]">
              <input
                type="checkbox"
                name="is_principal"
                value="1"
                defaultChecked={v?.is_principal === "1"}
                className="mt-1 size-4 accent-[#184429]"
              />
              <span>
                <span className="font-semibold">Agronome principal</span>
                <span className="block text-[12px] text-muted">
                  Voit toutes les coopératives et tous les diagnostics, valide
                  le référentiel.
                </span>
              </span>
            </label>
          </fieldset>
        ) : null}
      </div>
      <div className="flex justify-end gap-2 border-t border-line bg-surface px-6 py-4">
        <Button type="button" variant="secondary" onClick={onDone}>
          Annuler
        </Button>
        <Button type="submit" disabled={pending || (!chosen && !creating)}>
          {pending ? "Création…" : chosen ? "Affecter" : "Créer et affecter"}
        </Button>
      </div>
    </form>
  );
}

export function NewAgentDialog({
  organizations,
  kind = "agent",
  page,
  href,
}: {
  organizations: OrganizationOption[];
  kind?: PlatformKind;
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
            {WORDING[kind].button}
          </Link>
        </Button>
      ) : (
        <Button
          onClick={() => setOpen(true)}
          disabled={organizations.length === 0}
        >
          <Plus aria-hidden />
          {WORDING[kind].button}
        </Button>
      )}
      <FormSurface
        page={Boolean(page)}
        open={open || Boolean(page)}
        onClose={close}
        title={WORDING[kind].title}
        description={WORDING[kind].description}
      >
        <CreateForm
          key={round}
          organizations={organizations}
          onDone={close}
          kind={kind}
        />
      </FormSurface>
    </>
  );
}

export type AgentRow = {
  id: string;
  email?: string;
  firstName: string;
  lastName: string;
  phone: string;
  status: string;
  organization: string;
  accountActivated: boolean;
  employer?: string;
};

function Manage({
  agent,
  onDone,
  kind,
}: {
  agent: AgentRow;
  onDone: () => void;
  kind: PlatformKind;
}) {
  const [state, action, pending] = useActionState<AgentActionState, FormData>(
    agentAction,
    { status: "idle" },
  );
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const op = (
    name: string,
    label: string,
    variant: "secondary" | "danger" = "secondary",
  ) => (
    <form action={action}>
      <input type="hidden" name="membership_id" value={agent.id} />
      <input type="hidden" name="op" value={name} />
      <input type="hidden" name="kind" value={kind} />
      <Button type="submit" variant={variant} size="sm" disabled={pending}>
        {label}
      </Button>
    </form>
  );

  return (
    <div className="space-y-5 px-6 py-5">
      {state.status === "error" ? <Alert>{state.message}</Alert> : null}
      {state.status === "code" ? (
        <ActivationCodePanel
          code={state.code}
          firstName={agent.firstName}
          phone={agent.phone}
          organization={agent.organization}
          emailedTo={state.emailed ? (agent.email ?? null) : null}
          message={
            kind === "agent"
              ? agentMessage(
                  agent.firstName,
                  agent.organization,
                  agent.phone,
                  state.code,
                )
              : agronomistMessage(
                  agent.firstName,
                  agent.email ?? "",
                  state.code,
                )
          }
        />
      ) : null}
      <div className="space-y-2">
        <p className="text-[13px] font-semibold">Accès</p>
        <div className="flex flex-wrap gap-2">
          {!agent.accountActivated && state.status !== "code"
            ? op("code", "Nouveau code d'activation")
            : null}
          {agent.accountActivated &&
          state.status !== "code" &&
          !confirmReset ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setConfirmReset(true)}
            >
              Réinitialiser l&apos;accès
            </Button>
          ) : null}
          {agent.status === "active" ? op("suspend", "Suspendre") : null}
          {agent.status === "suspended" ? op("reactivate", "Réactiver") : null}
        </div>
        {confirmReset && state.status !== "code" ? (
          <div className="space-y-2 rounded-lg border border-line p-4">
            <p className="text-[13px] text-muted">
              Mot de passe ou code oublié : son mot de passe et son code PIN
              sont effacés et ses sessions ouvertes fermées. Vous obtenez un
              nouveau code d&apos;activation
              {kind === "agronomist" ? ", envoyé aussi par e-mail" : ""}. Ses
              données ne bougent pas.
            </p>
            <div className="flex flex-wrap gap-2">
              {op("reset", "Confirmer la réinitialisation")}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setConfirmReset(false)}
              >
                Annuler
              </Button>
            </div>
          </div>
        ) : null}
      </div>
      <form action={action} className="space-y-2">
        <input type="hidden" name="membership_id" value={agent.id} />
        <input type="hidden" name="op" value="employer" />
        <input type="hidden" name="kind" value={kind} />
        <Label htmlFor={`employer-${agent.id}`}>Employeur</Label>
        <div className="flex flex-wrap gap-2">
          <select
            id={`employer-${agent.id}`}
            name="employer"
            defaultValue={agent.employer || ""}
            className={`${SELECT} max-w-56`}
            required
          >
            <option value="" disabled>
              Non précisé
            </option>
            {Object.entries(EMPLOYERS).map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
          <Button type="submit" variant="secondary" disabled={pending}>
            Enregistrer
          </Button>
        </div>
      </form>
      <div className="space-y-2 rounded-lg border border-line p-4">
        <p className="text-[13px] font-semibold">
          Retirer de {agent.organization}
        </p>
        <p className="text-[13px] text-muted">
          {WORDING[kind].removed} Son compte et ses autres affectations sont
          conservés ; l&apos;historique reste consultable.
        </p>
        {confirmRevoke ? (
          <div className="flex flex-wrap gap-2">
            {op("revoke", "Confirmer le retrait", "danger")}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setConfirmRevoke(false)}
            >
              Annuler
            </Button>
          </div>
        ) : (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setConfirmRevoke(true)}
          >
            {WORDING[kind].remove}
          </Button>
        )}
      </div>
      <div className="flex justify-end">
        <Button type="button" variant="secondary" onClick={onDone}>
          Fermer
        </Button>
      </div>
    </div>
  );
}

export function ManageAgentDialog({
  agent,
  kind = "agent",
}: {
  agent: AgentRow;
  kind?: PlatformKind;
}) {
  const [open, setOpen] = useState(false);
  const [round, setRound] = useState(0);
  const close = () => {
    setOpen(false);
    setRound((r) => r + 1);
  };
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        Gérer
      </Button>
      <Modal
        open={open}
        onClose={close}
        title={`${agent.firstName} ${agent.lastName}`}
        description={agent.organization}
      >
        <Manage key={round} agent={agent} onDone={close} kind={kind} />
      </Modal>
    </>
  );
}
