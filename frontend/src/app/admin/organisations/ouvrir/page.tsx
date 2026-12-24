import {
  Check,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  Info,
  KeyRound,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { ADMIN_NAV } from "@/lib/navigation";
import {
  type StepKey,
  STEPS,
  checklist,
  nextStep,
  previousStep,
  readyToOpen,
  stepDone,
  stepOf,
} from "@/lib/opening";
import { formatPhone } from "@/lib/phone";
import { pickYear, yearOptions } from "@/lib/reference-campaigns";
import { ORGANIZATION_TYPE_LABELS, formatDate } from "@/lib/spaces";
import { cn } from "@/lib/utils";

import {
  addPerson,
  openOrganization,
  saveContract,
  saveIdentity,
  chooseReference,
  saveObjectives,
  setLead,
} from "./actions";
import { ContractTerms } from "./contract-terms";
import { AssignFields } from "./person-picker";
import { ZoneCommunes } from "./zone-communes";

export const metadata: Metadata = {
  title: "Ouvrir une organisation · Console d'administration",
};

const UUID = /^[0-9a-f-]{36}$/;
/** Lot 28B : organisations dont les membres sont invités par e-mail (ONG, bailleurs…). */
const EMAIL_TYPES = ["ngo", "institution", "public_agency", "company"];
const BASE = "/admin/organisations/ouvrir";

const ROLES = [
  {
    key: "manager",
    label: "Gérant",
    hint: "Dirige l'organisation dans PEST AI : membres, campagnes, rapports.",
  },
  {
    key: "agent",
    label: "Agent terrain",
    hint: "Enrôle les producteurs et suit les parcelles avec le téléphone.",
  },
  {
    key: "agronomist",
    label: "Agronome de terrain",
    hint: "Facultatif : agronome rattaché à l'organisation, en plus du référent.",
  },
] as const;

const field =
  "mt-1 h-11 w-full rounded-xl border border-line-strong bg-canvas px-3 text-[14px] focus:border-brand-600 focus:outline-none";

/**
 * Assistant « Ouvrir une organisation » (lot 24B, maquettes « Assistant, étape Équipe » et
 * « Assistant, étape Première campagne ») : 6 étapes sur une page entière. Le brouillon est une
 * organisation « en attente » enregistrée à chaque étape ; on peut s'arrêter et reprendre.
 */
export default async function OpenOrganizationPage({
  searchParams,
}: {
  searchParams: Promise<{
    id?: string;
    etape?: string;
    erreur?: string;
    role?: string;
    code?: string;
    personne?: string;
    courriel?: string;
    annee?: string;
    campagne?: string;
    prospect?: string;
  }>;
}) {
  const sp = await searchParams;
  const id = sp.id && UUID.test(sp.id) ? sp.id : null;
  const step = id ? stepOf(sp.etape) : "identite";
  const api = await getApi();
  const { data: me } = await api.GET("/api/v1/me/");
  if (!me) redirect("/connexion?erreur=session");
  if (!me.is_platform_admin) redirect("/espaces?erreur=acces");

  const [
    orgResult,
    contractsResult,
    agentsResult,
    agronomistsResult,
    zonesResult,
    cropsResult,
    teamResult,
    campaignsResult,
  ] = await Promise.all([
    id
      ? api.GET("/api/v1/platform/organizations/{id}/", {
          params: { path: { id } },
        })
      : null,
    id
      ? api.GET("/api/v1/platform/organizations/{id}/contracts/", {
          params: { path: { id } },
        })
      : null,
    id
      ? api.GET("/api/v1/platform/agents/", {
          params: { query: { organization: id } },
        })
      : null,
    id
      ? api.GET("/api/v1/platform/agronomists/", {
          params: { query: { organization: id } },
        })
      : null,
    api.GET("/api/v1/knowledge/zones/"),
    api.GET("/api/v1/crops/"),
    api.GET("/api/v1/platform/agronomists/", {
      params: { query: { team: "pest_ai" } },
    }),
    id
      ? api.GET("/api/v1/platform/organizations/{id}/campaigns/", {
          params: { path: { id } },
        })
      : null,
  ]);
  const org = orgResult?.data ?? null;
  if (id && !org) redirect("/admin/organisations");
  // Lot 29 : ouverture depuis une fiche du répertoire, identité pré-remplie.
  const prospectId =
    !id && sp.prospect && UUID.test(sp.prospect) ? sp.prospect : null;
  const prospect = prospectId
    ? ((
        await api.GET("/api/v1/platform/prospects/{id}/", {
          params: { path: { id: prospectId } },
        })
      ).data ?? null)
    : null;
  if (org && org.status !== "pending")
    redirect(`/admin/organisations/${org.id}`);

  const contracts = contractsResult?.data ?? [];
  const agents = (agentsResult?.data?.results ?? []).filter(
    (p) => p.status !== "revoked",
  );
  const agronomists = (agronomistsResult?.data?.results ?? []).filter(
    (p) => p.status !== "revoked",
  );
  // Référents possibles : agronomes actifs de l'équipe PEST AI (une ligne par personne).
  const reviewers = [
    ...new Map(
      (teamResult.data?.results ?? [])
        .filter((a) => a.status === "active")
        .map((a) => [
          a.user.id,
          { id: a.user.id, name: `${a.user.first_name} ${a.user.last_name}` },
        ]),
    ).values(),
  ];
  const campaigns = campaignsResult?.data ?? [];
  // Étape 5 (lot 24E) : campagnes types publiées et actuelles de la zone, année en cours par défaut.
  const refYear = pickYear(sp.annee);
  const references =
    step === "campagne" && org?.agro_zone
      ? ((
          await api.GET("/api/v1/platform/reference-campaigns/", {
            params: {
              query: {
                zone: org.agro_zone,
                year: refYear,
                status: "published",
                current: true,
              },
            },
          })
        ).data ?? [])
      : [];
  const checks = checklist({
    organization: org,
    contracts,
    agents,
    campaigns,
  });
  const zones = zonesResult.data ?? [];
  const crops = cropsResult.data ?? [];
  const zoneName = zones.find((z) => z.code === org?.agro_zone)?.name;
  const index = STEPS.findIndex((s) => s.key === step);

  return (
    <AppShell
      nav={ADMIN_NAV}
      activeHref="/admin/organisations"
      workspace={{
        name: "Console d'administration",
        roleLabel: "Plateforme PEST AI",
        initials: "PA",
        dark: true,
      }}
      user={{
        firstName: me.first_name,
        lastName: me.last_name,
        roleLabel: "Super-admin",
      }}
      breadcrumbs={[
        "Console d'administration",
        "Organisations",
        "Ouvrir une organisation",
      ]}
      spaceLabel="Console Admin"
      search={null}
    >
      <PageHeader
        back={{ href: "/admin/organisations", label: "Organisations" }}
        overline={`Étape ${index + 1} sur ${STEPS.length}`}
        title={org ? org.name : "Ouvrir une organisation"}
        description={
          org
            ? "Brouillon enregistré à chaque étape. Vous pouvez vous arrêter et reprendre plus tard depuis la liste des organisations."
            : "Six étapes : identité et zone, objectifs, contrat, équipe, première campagne, récapitulatif."
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        <nav
          aria-label="Étapes"
          className="min-w-0 lg:sticky lg:top-4 lg:self-start"
        >
          <ol className="flex gap-2 overflow-x-auto lg:flex-col">
            {STEPS.map((s, i) => {
              const done =
                s.key === "campagne"
                  ? campaigns.length > 0 || index > i
                  : s.key === "recapitulatif"
                    ? false
                    : stepDone(checks, s.key);
              const current = s.key === step;
              const reachable = Boolean(id) || s.key === "identite";
              const body = (
                <>
                  <span
                    className={cn(
                      "grid size-7 shrink-0 place-items-center rounded-full text-[12px] font-bold",
                      current
                        ? "bg-forest text-white"
                        : done
                          ? "bg-brand-100 text-forest"
                          : "bg-subtle text-muted",
                    )}
                  >
                    {done && !current ? (
                      <Check className="size-3.5" aria-hidden />
                    ) : (
                      i + 1
                    )}
                  </span>
                  <span
                    className={cn(
                      "text-[14px] whitespace-nowrap",
                      current ? "font-bold" : "font-semibold text-muted",
                    )}
                  >
                    {s.label}
                  </span>
                </>
              );
              return (
                <li key={s.key}>
                  {reachable ? (
                    <Link
                      href={`${BASE}?id=${id}&etape=${s.key}`}
                      aria-current={current ? "step" : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-2xl px-3 py-2.5",
                        current ? "bg-canvas shadow-card" : "hover:bg-surface",
                      )}
                    >
                      {body}
                    </Link>
                  ) : (
                    <span className="flex items-center gap-3 px-3 py-2.5 opacity-60">
                      {body}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>

        <Card className="p-5 sm:p-7">
          {sp.erreur ? (
            <p
              role="alert"
              className="mb-5 flex items-start gap-2 rounded-xl bg-danger/10 px-4 py-3 text-[14px] text-danger"
            >
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              {sp.erreur}
            </p>
          ) : null}

          {step === "identite" ? (
            <form action={saveIdentity} className="grid gap-4 sm:grid-cols-2">
              <StepTitle
                title="Identité et zone"
                text="Qui est l'organisation et où elle travaille. La zone décide des campagnes de référence proposées."
              />
              <input type="hidden" name="id" value={id ?? ""} />
              {prospect ? (
                <>
                  <input type="hidden" name="prospect" value={prospect.id} />
                  <p className="rounded-xl bg-brand-50 px-4 py-3 text-[13px] text-forest sm:col-span-2">
                    Pré-rempli depuis le répertoire :{" "}
                    <strong>{prospect.name}</strong>. Vérifiez la zone et les
                    communes ; la fiche passera à « Ouverte sur PEST AI ».
                  </p>
                </>
              ) : null}
              <label className="block sm:col-span-2">
                <span className="text-[13px] font-semibold">
                  Nom de l’organisation
                </span>
                <input
                  name="name"
                  required
                  defaultValue={org?.name ?? prospect?.name ?? ""}
                  placeholder="GIE des producteurs de Mboro"
                  className={field}
                />
              </label>
              <label className="block">
                <span className="text-[13px] font-semibold">
                  Sigle (facultatif)
                </span>
                <input
                  name="short_name"
                  defaultValue={org?.short_name ?? ""}
                  className={field}
                />
              </label>
              <label className="block">
                <span className="text-[13px] font-semibold">Type</span>
                <select
                  name="organization_type"
                  defaultValue={org?.organization_type ?? "cooperative"}
                  className={field}
                >
                  {Object.entries(ORGANIZATION_TYPE_LABELS)
                    .filter(([k]) => k !== "pest_ai")
                    .map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                </select>
              </label>
              <ZoneCommunesLoader
                zones={zones}
                zone={org?.agro_zone ?? prospect?.commune?.agro_zone ?? ""}
                selected={
                  org?.communes ??
                  (prospect?.commune ? [prospect.commune.code] : [])
                }
              />
              <label className="block">
                <span className="text-[13px] font-semibold">
                  Téléphone (facultatif)
                </span>
                <input
                  name="phone_number"
                  type="tel"
                  defaultValue={
                    org?.phone_number
                      ? formatPhone(org.phone_number)
                      : prospect?.phone
                        ? formatPhone(prospect.phone)
                        : ""
                  }
                  className={field}
                />
              </label>
              <label className="block">
                <span className="text-[13px] font-semibold">
                  E-mail (facultatif)
                </span>
                <input
                  name="email"
                  type="email"
                  defaultValue={org?.email ?? ""}
                  className={field}
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-[13px] font-semibold">
                  Adresse (facultatif)
                </span>
                <input
                  name="address"
                  defaultValue={org?.address ?? prospect?.address ?? ""}
                  className={field}
                />
              </label>
              <StepActions
                step={step}
                id={id}
                submit={
                  org
                    ? "Enregistrer et continuer"
                    : "Créer le brouillon et continuer"
                }
              />
            </form>
          ) : null}

          {step === "objectifs" && org ? (
            <form action={saveObjectives} className="grid gap-4 sm:grid-cols-2">
              <StepTitle
                title="Objectifs"
                text="Ce que l'organisation vise sur le contrat. Les tableaux de bord compareront le réalisé à ces chiffres."
              />
              <input type="hidden" name="id" value={org.id} />
              <label className="block">
                <span className="text-[13px] font-semibold">
                  Producteurs visés
                </span>
                <input
                  name="target_members"
                  type="number"
                  min={1}
                  step={1}
                  required
                  defaultValue={org.target_members ?? ""}
                  className={field}
                />
              </label>
              <label className="block">
                <span className="text-[13px] font-semibold">
                  Surface visée (hectares)
                </span>
                <input
                  name="target_hectares"
                  inputMode="decimal"
                  required
                  defaultValue={org.target_hectares ?? ""}
                  placeholder="80"
                  className={field}
                />
              </label>
              <fieldset className="sm:col-span-2">
                <legend className="text-[13px] font-semibold">
                  Spéculations
                </legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {crops.map((c) => (
                    <label
                      key={c.code}
                      className="cursor-pointer rounded-full border border-line-strong px-4 py-2 text-[14px] font-semibold has-checked:border-forest has-checked:bg-forest has-checked:text-white"
                    >
                      <input
                        type="checkbox"
                        name="target_crops"
                        value={c.code}
                        defaultChecked={(org.target_crops ?? []).includes(
                          c.code,
                        )}
                        className="sr-only"
                      />
                      {c.name_fr}
                    </label>
                  ))}
                </div>
              </fieldset>
              <StepActions step={step} id={id} />
            </form>
          ) : null}

          {step === "contrat" && org ? (
            <ContractStep
              orgId={org.id}
              contracts={contracts}
              campaigns={campaigns}
            />
          ) : null}

          {step === "equipe" && org ? (
            <div className="space-y-6">
              <StepTitle
                title="Équipe"
                text="Une organisation ne s'ouvre pas sans gérant, agronome référent de l'équipe PEST AI et au moins un agent terrain. Pour affecter quelqu'un, cherchez d'abord une personne déjà inscrite."
              />
              {sp.code ? (
                <p className="flex items-start gap-2 rounded-xl bg-brand-50 px-4 py-3 text-[14px]">
                  <KeyRound
                    className="mt-0.5 size-4 shrink-0 text-forest"
                    aria-hidden
                  />
                  {sp.courriel ? (
                    <span>
                      Invitation envoyée par e-mail à{" "}
                      {sp.personne ?? "la personne"} ({sp.courriel}), avec le
                      lien d’activation. Code de secours si l’e-mail n’arrive
                      pas :{" "}
                      <strong className="tracking-wider">{sp.code}</strong>
                    </span>
                  ) : (
                    <span>
                      Invitation envoyée à {sp.personne ?? "la personne"}. Code
                      d’activation à lui transmettre :{" "}
                      <strong className="tracking-wider">{sp.code}</strong>
                    </span>
                  )}
                </p>
              ) : null}
              <TeamSummary
                managers={org.managers ?? []}
                lead={org.lead ?? null}
                reviewers={reviewers}
                orgId={org.id}
                agronomists={agronomists
                  .filter((p) => p.user.id !== org.lead?.id)
                  .map((p) => ({
                    ...p.user,
                    status: p.status,
                  }))}
                agents={agents.map((p) => ({ ...p.user, status: p.status }))}
              />
              <form
                action={addPerson}
                className="space-y-4 rounded-[20px] border border-line p-4 sm:p-5"
              >
                <input type="hidden" name="id" value={org.id} />
                <AssignFields
                  roles={ROLES}
                  initialRole={sp.role ?? firstMissingRole(checks)}
                  managerByEmail={EMAIL_TYPES.includes(org.organization_type)}
                />
                <p className="text-[12.5px] text-muted">
                  Un numéro déjà inscrit reprend le compte existant.
                </p>
                <Button type="submit">Affecter</Button>
              </form>
              <StepActions step={step} id={id} />
            </div>
          ) : null}

          {step === "campagne" && org ? (
            <div className="space-y-5">
              <StepTitle
                title="Première campagne"
                text="Choisissez une campagne type préparée par PEST AI pour la zone : la campagne de l'organisation en hérite (saison, dates, spéculations), et le contrat, à l'étape suivante, en prendra les dates. Étape facultative."
              />
              {sp.campagne ? (
                <p
                  role="status"
                  className="flex items-start gap-2 rounded-xl bg-brand-50 px-4 py-3 text-[14px]"
                >
                  <CircleCheck
                    className="mt-0.5 size-4 shrink-0 text-forest"
                    aria-hidden
                  />
                  Campagne « {sp.campagne} » créée pour l’organisation.
                </p>
              ) : null}
              {campaigns.length ? (
                <div>
                  <p className="text-[13px] font-semibold">
                    Campagnes de l’organisation
                  </p>
                  <ul className="mt-2 space-y-2">
                    {campaigns.map((c) => (
                      <li
                        key={c.id}
                        className="rounded-[20px] border border-line px-4 py-3 text-[14px]"
                      >
                        <span className="font-semibold">{c.name}</span>
                        <span className="block text-[12.5px] text-muted">
                          {c.season_label} {c.year}, du{" "}
                          {formatDate(c.start_date)}
                          {c.end_date ? ` au ${formatDate(c.end_date)}` : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {!org.agro_zone ? (
                <p className="flex items-start gap-3 rounded-2xl bg-gold/15 px-4 py-3 text-[14px]">
                  <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>
                    Choisissez d’abord la zone agroécologique (étape Identité) :
                    les campagnes types proposées dépendent de la zone.
                  </span>
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-semibold">
                      Campagnes types actuelles, {zoneName}
                    </span>
                    <span className="flex-1" />
                    {yearOptions().map((y) => (
                      <Link
                        key={y}
                        href={`${BASE}?id=${org.id}&etape=campagne&annee=${y}`}
                        aria-current={y === refYear ? "page" : undefined}
                        className={cn(
                          "rounded-full border px-3 py-1.5 text-[13px] font-semibold",
                          y === refYear
                            ? "border-forest bg-forest text-white"
                            : "border-line-strong hover:border-forest/40",
                        )}
                      >
                        {y}
                      </Link>
                    ))}
                  </div>
                  {references.length ? (
                    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {references.map((r) => {
                        const taken = campaigns.some(
                          (c) => c.reference === r.id,
                        );
                        const fits = (org.target_crops ?? []).some((code) =>
                          r.crops.includes(code),
                        );
                        return (
                          <li
                            key={r.id}
                            className="rounded-[20px] border border-line p-4"
                          >
                            <p className="text-[12.5px] text-muted">
                              {r.season_label} {r.year}
                            </p>
                            <p className="text-[15px] font-bold">{r.name}</p>
                            <p className="mt-1 text-[13px]">
                              {r.crop_details.map((c) => c.name).join(", ")}
                              {fits ? (
                                <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-[12px] font-semibold text-forest">
                                  spéculation visée
                                </span>
                              ) : null}
                            </p>
                            <p className="mt-1 text-[12.5px] text-muted">
                              Semis du {formatDate(r.sowing_start)} au{" "}
                              {formatDate(r.sowing_end)}, fin le{" "}
                              {formatDate(r.end_date)}
                            </p>
                            <p
                              className={cn(
                                "mt-2 rounded-xl px-3 py-2 text-[13px]",
                                r.window.state === "late"
                                  ? "bg-warning-bg text-warning"
                                  : r.window.state === "too_late"
                                    ? "bg-danger/10 text-danger"
                                    : "bg-brand-50 text-forest",
                              )}
                            >
                              <span className="font-bold">
                                {r.window.label}.
                              </span>{" "}
                              {r.window.advice}
                            </p>
                            <form action={chooseReference} className="mt-3">
                              <input type="hidden" name="id" value={org.id} />
                              <input
                                type="hidden"
                                name="reference"
                                value={r.id}
                              />
                              <Button type="submit" size="sm" disabled={taken}>
                                {taken
                                  ? "Déjà choisie"
                                  : "Choisir cette campagne"}
                              </Button>
                            </form>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="rounded-2xl border border-dashed border-line-strong px-4 py-4 text-[14px] text-muted">
                      Aucune campagne type publiée et actuelle pour {zoneName}{" "}
                      en {refYear}. Préparez-la dans Organisations, Campagnes
                      types, ou passez cette étape : la campagne pourra être
                      créée plus tard.
                    </p>
                  )}
                </>
              )}
              <StepActions
                step={step}
                id={id}
                skippable={campaigns.length === 0}
              />
            </div>
          ) : null}

          {step === "recapitulatif" && org ? (
            <div className="space-y-5">
              <StepTitle
                title="Récapitulatif"
                text="Tout ce qui est obligatoire doit être fait pour ouvrir l'organisation."
              />
              <ul className="divide-y divide-line rounded-[20px] border border-line">
                {checks.map((c) => (
                  <li key={c.key} className="flex items-center gap-3 px-4 py-3">
                    {c.done ? (
                      <CircleCheck
                        className="size-5 shrink-0 text-forest"
                        aria-hidden
                      />
                    ) : (
                      <CircleDashed
                        className={cn(
                          "size-5 shrink-0",
                          c.required ? "text-danger" : "text-muted",
                        )}
                        aria-hidden
                      />
                    )}
                    <span className="flex-1 text-[14px] font-semibold">
                      {c.label}
                      {!c.required ? (
                        <span className="font-normal text-muted">
                          {" "}
                          (facultatif)
                        </span>
                      ) : null}
                    </span>
                    {!c.done ? (
                      <Link
                        href={`${BASE}?id=${org.id}&etape=${c.step}`}
                        className="text-[13px] font-bold text-brand-700 hover:underline"
                      >
                        Compléter
                      </Link>
                    ) : (
                      <span className="sr-only">Fait</span>
                    )}
                  </li>
                ))}
              </ul>
              <form
                action={openOrganization}
                className="flex flex-wrap items-center gap-3"
              >
                <input type="hidden" name="id" value={org.id} />
                <Button type="submit" size="lg" disabled={!readyToOpen(checks)}>
                  Ouvrir l’organisation
                </Button>
                {!readyToOpen(checks) ? (
                  <span className="text-[13px] text-muted">
                    Complétez les points en rouge pour ouvrir.
                  </span>
                ) : (
                  <span className="text-[13px] text-muted">
                    L’organisation passera au statut « Active ».
                  </span>
                )}
              </form>
            </div>
          ) : null}
        </Card>
      </div>
    </AppShell>
  );
}

function firstMissingRole(checks: ReturnType<typeof checklist>): string {
  if (!checks.find((c) => c.key === "manager")?.done) return "manager";
  return "agent";
}

/** Les communes sont chargées une fois et filtrées dans le navigateur selon la zone. */
async function ZoneCommunesLoader({
  zones,
  zone,
  selected,
}: {
  zones: { code: string; name: string }[];
  zone: string;
  selected: string[];
}) {
  const api = await getApi();
  const { data } = await api.GET("/api/v1/communes/");
  return (
    <ZoneCommunes
      zones={zones}
      communes={data ?? []}
      zone={zone}
      selected={selected}
    />
  );
}

async function ContractStep({
  orgId,
  contracts,
  campaigns,
}: {
  orgId: string;
  contracts: {
    id: string;
    status: string;
    offer_name: string;
    start_date: string;
    end_date?: string | null;
    duration_seasons?: number | null;
    campaigns_used: number;
  }[];
  campaigns: { name: string; start_date: string; end_date?: string | null }[];
}) {
  const live = contracts.filter((c) =>
    ["active", "expiring", "upcoming"].includes(c.status),
  );
  if (live.length) {
    const c = live[0]!;
    return (
      <div className="space-y-5">
        <StepTitle
          title="Contrat"
          text="Le contrat fixe l'offre, la durée et les limites (producteurs, agents, hectares)."
        />
        <p className="flex items-start gap-2 rounded-2xl bg-brand-50 px-4 py-3 text-[14px]">
          <CircleCheck
            className="mt-0.5 size-4 shrink-0 text-forest"
            aria-hidden
          />
          <span>
            Contrat <strong>{c.offer_name}</strong> du{" "}
            {formatDate(c.start_date)}
            {c.end_date ? ` au ${formatDate(c.end_date)}` : ""}, campagnes
            couvertes : {c.campaigns_used}
            {c.duration_seasons ? ` sur ${c.duration_seasons}` : ""}. Il se
            modifie depuis la page Contrats.
          </span>
        </p>
        <StepActions step="contrat" id={orgId} />
      </div>
    );
  }
  const api = await getApi();
  const { data } = await api.GET("/api/v1/platform/offers/");
  const offers = (data ?? []).filter((o) => o.status !== "retired");
  const today = new Date().toISOString().slice(0, 10);
  return (
    <form action={saveContract} className="grid gap-4 sm:grid-cols-2">
      <StepTitle
        title="Contrat"
        text="Choisissez l'offre : ses limites (producteurs, agents, hectares) sont reprises dans le contrat."
      />
      <input type="hidden" name="id" value={orgId} />
      {offers.length === 0 ? (
        <p className="text-[14px] text-muted sm:col-span-2">
          Aucune offre active. Créez-en une depuis la page{" "}
          <Link
            href="/admin/offres"
            className="font-bold text-brand-700 hover:underline"
          >
            Offres
          </Link>
          .
        </p>
      ) : (
        <ContractTerms
          offers={offers}
          campaign={
            [...campaigns].sort((a, b) =>
              a.start_date.localeCompare(b.start_date),
            )[0] ?? null
          }
          today={today}
        />
      )}
      <label className="block">
        <span className="text-[13px] font-semibold">Signé le (facultatif)</span>
        <input name="signed_on" type="date" className={field} />
      </label>
      <label className="block">
        <span className="text-[13px] font-semibold">
          Signataire (facultatif)
        </span>
        <input name="signatory" className={field} />
      </label>
      <StepActions
        step="contrat"
        id={orgId}
        submit="Enregistrer le contrat et continuer"
      />
    </form>
  );
}

type Member = {
  first_name: string;
  last_name: string;
  phone_number: string;
  status: string;
};

function TeamSummary({
  managers,
  lead,
  reviewers,
  orgId,
  agronomists,
  agents,
}: {
  managers: Member[];
  lead: { id: string; first_name: string; last_name: string } | null;
  reviewers: { id: string; name: string }[];
  orgId: string;
  agronomists: Member[];
  agents: Member[];
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <PeopleBox label="Gérant" people={managers} required />
      <div
        className={cn(
          "rounded-[20px] border p-4",
          lead ? "border-line" : "border-dashed border-danger/50",
        )}
      >
        <p className="text-[13px] font-bold">
          Agronome référent (équipe PEST AI)
        </p>
        {lead ? (
          <p className="mt-2 text-[14px] font-semibold">
            {lead.first_name} {lead.last_name}
          </p>
        ) : reviewers.length ? (
          <form action={setLead} className="mt-2 flex gap-2">
            <input type="hidden" name="id" value={orgId} />
            <label className="min-w-0 flex-1">
              <span className="sr-only">Agronome référent</span>
              <select
                name="lead_agronomist"
                required
                defaultValue=""
                className={cn(field, "mt-0 h-10")}
              >
                <option value="" disabled>
                  Choisir
                </option>
                {reviewers.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
            <Button type="submit">Désigner</Button>
          </form>
        ) : (
          <p className="mt-2 text-[13px] text-danger">
            Aucun agronome actif dans l’équipe PEST AI.{" "}
            <Link href="/admin/agronomes" className="font-bold underline">
              Ajouter un agronome
            </Link>
          </p>
        )}
      </div>
      <PeopleBox label="Agents terrain" people={agents} required />
      {agronomists.length ? (
        <PeopleBox label="Agronomes de terrain" people={agronomists} />
      ) : null}
    </div>
  );
}

function PeopleBox({
  label,
  people,
  required = false,
}: {
  label: string;
  people: Member[];
  required?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-[20px] border p-4",
        people.length || !required
          ? "border-line"
          : "border-dashed border-danger/50",
      )}
    >
      <p className="text-[13px] font-bold">{label}</p>
      {people.length ? (
        <ul className="mt-2 space-y-1.5">
          {people.map((p) => (
            <li key={p.phone_number} className="text-[14px]">
              <span className="font-semibold">
                {p.first_name} {p.last_name}
              </span>
              <span className="block text-[12.5px] text-muted">
                {formatPhone(p.phone_number)}
                {p.status === "invited" ? ", invitation envoyée" : ""}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[13px] text-danger">À affecter</p>
      )}
    </div>
  );
}

function StepTitle({ title, text }: { title: string; text: string }) {
  return (
    <div className="sm:col-span-2">
      <h2 className="text-[20px] font-bold">{title}</h2>
      <p className="mt-1 max-w-[62ch] text-[14px] text-muted">{text}</p>
    </div>
  );
}

function StepActions({
  step,
  id,
  submit,
  skippable = true,
}: {
  step: StepKey;
  id: string | null;
  submit?: string;
  /** Étape facultative pas encore faite : « Passer cette étape » au lieu de « Continuer ». */
  skippable?: boolean;
}) {
  const prev = previousStep(step);
  const next = nextStep(step);
  return (
    <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5 sm:col-span-2">
      {prev && id ? (
        <Button asChild variant="secondary">
          <Link href={`${BASE}?id=${id}&etape=${prev}`}>Précédent</Link>
        </Button>
      ) : null}
      <span className="flex-1" />
      {submit || step === "objectifs" ? (
        <Button type="submit">{submit ?? "Enregistrer et continuer"}</Button>
      ) : id ? (
        <Button asChild>
          <Link href={`${BASE}?id=${id}&etape=${next}`}>
            {step === "campagne" && skippable
              ? "Passer cette étape"
              : "Continuer"}
          </Link>
        </Button>
      ) : null}
    </div>
  );
}
