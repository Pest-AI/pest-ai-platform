import {
  ArrowRight,
  BellRing,
  Satellite,
  CalendarRange,
  Clock3,
  Map as MapIcon,
  Radio,
  UserPlus,
  UsersRound,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { CampaignJourney } from "@/components/campaign-journey";
import { CampaignNow } from "@/components/campaign-now";
import { AutoSubmitSelect } from "@/components/auto-submit-select";
import {
  ActivityChartCard,
  CropsChartCard,
  PlacesChartCard,
  ProductionChartCard,
} from "@/components/cooperative-charts";
import { StatusPill } from "@/components/list-toolbar";
import { Card } from "@/components/ui/card";
import { VegetationWatch } from "@/components/vegetation-watch";
import { currentWorkspace, getApi } from "@/lib/api/client";
import { getCampaignScope } from "@/lib/campaign";
import { campaignJourney } from "@/lib/campaign-journey";
import { timeline } from "@/lib/campaign-timing";
import {
  loadCampaignTiming,
  loadJourneyInput,
} from "@/lib/campaign-journey-data";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";
import { hectares } from "@/lib/parcels";
import { formatPhone } from "@/lib/phone";
import { producerInitials } from "@/lib/producers";
import { isCarrier } from "@/lib/programs";
import {
  ORGANIZATION_TYPE_LABELS,
  countSince,
  formatDate,
  organizationInitials,
  primaryRoleLabel,
} from "@/lib/spaces";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Accueil" };

type Step = { label: string; done: boolean; href?: string };

/** Mise en route (affichée tant qu'une étape reste à faire) : avancement et étapes restantes. */
function OnboardingBrief({ steps }: { steps: Step[] }) {
  const done = steps.filter((st) => st.done).length;
  return (
    <Card className="px-5 py-4">
      <div className="flex items-center justify-between gap-3">
        <p className="font-display text-[16px] font-semibold">Mise en route</p>
        <span className="tabular font-mono text-[13px] font-bold text-gold-deep">
          {done}/{steps.length}
        </span>
      </div>
      <div
        className="mt-2 h-2 overflow-hidden rounded-full bg-subtle"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={steps.length}
        aria-valuenow={done}
        aria-label="Mise en route"
      >
        <div
          className="h-full rounded-full bg-leaf"
          style={{ width: `${(100 * done) / steps.length}%` }}
        />
      </div>
      <ul className="mt-3 space-y-1.5">
        {steps
          .filter((st) => !st.done)
          .map((st) => (
            <li key={st.label} className="text-[13.5px]">
              {st.href ? (
                <Link
                  href={st.href}
                  className="inline-flex items-center gap-1.5 font-semibold text-brand-700 hover:underline"
                >
                  {st.label}
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              ) : (
                <span className="text-muted">{st.label} · bientôt</span>
              )}
            </li>
          ))}
      </ul>
    </Card>
  );
}

const STEP_TONE: Record<string, string> = {
  done: "bg-leaf",
  current: "bg-gold",
  blocked: "bg-gold",
  todo: "bg-subtle",
};

/** Où en est la campagne, en bref : frise des étapes et l'étape qui demande d'agir. */
function CampaignOverview({
  steps,
  focus,
  campaignId,
  campaignName,
}: {
  steps: {
    key: string;
    label: string;
    state: string;
    detail: string;
    href?: string;
  }[];
  focus: { label: string; detail: string; state: string; href?: string } | null;
  campaignId: string;
  campaignName: string;
}) {
  return (
    <Card className="px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-[16px] font-bold">
          Où en est la campagne
        </h2>
        <Link
          href="/tableau-de-bord?vue=campagne"
          className="inline-flex items-center gap-1 text-[13px] font-semibold text-brand-700 hover:underline"
        >
          Détail de {campaignName}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
      <ol className="mt-3 flex gap-1">
        {steps.map((st) => (
          <li
            key={st.key}
            className="min-w-0 flex-1"
            title={`${st.label} : ${st.detail}`}
          >
            <span
              className={cn(
                "block h-2 rounded-full",
                STEP_TONE[st.state] ?? "bg-subtle",
              )}
            />
            <span
              className={cn(
                "mt-1.5 block truncate text-center text-[11px]",
                st.state === "todo" ? "text-muted" : "font-semibold text-ink",
                st.state === "current" && "text-warning",
                st.state === "blocked" && "text-warning",
              )}
            >
              {st.label}
            </span>
          </li>
        ))}
      </ol>
      {focus ? (
        <Link
          href={focus.href ?? `/campagnes/${campaignId}`}
          className={cn(
            "mt-3 flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors",
            focus.state === "blocked"
              ? "bg-danger-bg hover:bg-danger-bg/70"
              : "bg-warning-bg hover:bg-gold-soft",
          )}
        >
          <span className="min-w-0 flex-1">
            <span className="block text-[12px] font-bold text-muted">
              Ce qu&apos;il faut faire maintenant
            </span>
            <span className="block text-[13.5px] font-semibold text-ink">
              {focus.label} : {focus.detail}
            </span>
          </span>
          <ArrowRight className="size-4 shrink-0 text-forest" aria-hidden />
        </Link>
      ) : (
        <p className="mt-3 rounded-xl bg-surface px-3 py-2.5 text-[13.5px] text-muted">
          Rien de bloqué : la campagne suit son cours.
        </p>
      )}
    </Card>
  );
}

/** Parcelles dont la vigueur baisse (satellite), en bref ; le détail est dans l'onglet Terrain. */
function VegetationBrief({
  data,
}: {
  data: {
    summary: { drop: number; tracked: number };
    parcels: {
      id: string;
      state: string;
      local_name: string;
      agroid: string | null;
      crop: string;
      change_pct?: number | null;
    }[];
  };
}) {
  const drops = data.parcels.filter((p) => p.state === "drop").slice(0, 3);
  return (
    <Card className="px-5 py-4">
      <div className="flex items-center justify-between gap-2">
        <p className="font-display text-[16px] font-semibold">
          Parcelles à surveiller
        </p>
        <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-forest">
          <Satellite className="size-3" aria-hidden />
          satellite
        </span>
      </div>
      {drops.length ? (
        <ul className="mt-2 space-y-1.5">
          {drops.map((p) => (
            <li key={p.id}>
              <Link
                href={`/parcelles/${p.id}`}
                className="flex items-center gap-2 text-[13.5px] hover:underline"
              >
                <span
                  className="size-2 shrink-0 rounded-full bg-gold"
                  aria-hidden
                />
                <span className="min-w-0 flex-1 truncate">
                  {p.local_name || p.agroid || "Parcelle"} ·{" "}
                  {p.crop.toLowerCase()}
                </span>
                {p.change_pct !== null && p.change_pct !== undefined ? (
                  <span className="tabular shrink-0 font-semibold text-warning">
                    {p.change_pct.toLocaleString("fr-FR")} %
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[13.5px] text-muted">
          Aucune baisse de vigueur sur les {data.summary.tracked} parcelles
          suivies.
        </p>
      )}
      <Link
        href="/tableau-de-bord?vue=terrain"
        className="mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-brand-700 hover:underline"
      >
        Tout le suivi satellite
        <ArrowRight className="size-3.5" aria-hidden />
      </Link>
    </Card>
  );
}

type ProducerRow = {
  id: string;
  first_name: string;
  last_name: string;
  locality_text?: string | null;
  phone_number?: string | null;
  assignment?: { start_date: string } | null;
};

/** Derniers producteurs enregistrés (3 en bref, 5 dans l'onglet Terrain). */
function LatestProducers({
  items,
  count,
  limit,
}: {
  items: ProducerRow[];
  count: number | null;
  limit: number;
}) {
  return (
    <Card className="px-5 py-4">
      <div className="flex items-center justify-between gap-3">
        <p className="font-display text-[16px] font-semibold">
          Derniers producteurs
        </p>
        {count ? (
          <Link
            href="/producteurs"
            className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-brand-700 hover:underline"
          >
            Voir tout
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        ) : null}
      </div>
      {items.length === 0 ? (
        <p className="mt-2 text-[13.5px] text-muted">
          {count === null
            ? "Registre non accessible avec votre rôle."
            : "Aucun producteur pour le moment."}
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {items.slice(0, limit).map((p) => (
            <li key={p.id}>
              <Link
                href={`/producteurs/${p.id}`}
                className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-surface"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-50 font-display text-[10.5px] font-bold text-forest">
                  {producerInitials(p.first_name, p.last_name)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-semibold">
                    {p.first_name} {p.last_name}
                  </span>
                  <span className="block truncate text-[12px] text-muted">
                    {p.locality_text || "Village non renseigné"}
                    {p.phone_number ? ` · ${formatPhone(p.phone_number)}` : ""}
                  </span>
                </span>
                <span className="tabular shrink-0 font-mono text-[11.5px] text-muted">
                  {p.assignment ? formatDate(p.assignment.start_date) : ""}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

type InvitedMember = {
  id: string;
  roles: string[];
  created_at: string;
  user: { first_name: string; last_name: string; account_activated: boolean };
};

/** Invitations en attente d'acceptation (onglet Équipe et contrat). */
function InvitationsCard({
  invited,
  visible,
}: {
  invited: InvitedMember[];
  visible: boolean;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[17px]">Invitations en attente</h2>
        {visible ? (
          <Link
            href="/equipe?statut=invited"
            className="inline-flex items-center gap-1 text-[13px] font-semibold text-brand-700 hover:underline"
          >
            Équipe
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        ) : null}
      </div>
      {invited.length === 0 ? (
        <p className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-surface px-4 py-6 text-center text-[13px] text-muted">
          {visible ? (
            <>
              <UserPlus className="size-4" aria-hidden />
              Aucune invitation en attente.
            </>
          ) : (
            "Réservé aux administrateurs et aux gérants."
          )}
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {invited.slice(0, 8).map((m) => (
            <li key={m.id} className="flex items-center gap-3 py-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-warning-bg font-display text-[11px] font-bold text-[#8a5a00]">
                {`${m.user.first_name.charAt(0)}${m.user.last_name.charAt(0)}`.toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-semibold">
                  {m.user.first_name} {m.user.last_name}
                </span>
                <span className="block truncate text-[12px] text-muted">
                  {primaryRoleLabel(m.roles)}
                  {!m.user.account_activated ? " · compte à activer" : ""}
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 text-[12px] text-muted">
                <Clock3 className="size-3.5" aria-hidden />
                <span className="tabular font-mono">
                  {formatDate(m.created_at)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {invited.length > 0 ? (
        <div className="mt-3">
          <StatusPill tone="warning">
            {invited.length} en attente d&apos;acceptation
          </StatusPill>
        </div>
      ) : null}
    </Card>
  );
}

/** Lot 46B : onglets de l'accueil ; « ensemble » montre l'essentiel de chacun. */
const VIEWS = [
  { key: "ensemble", label: "Vue d'ensemble" },
  { key: "campagne", label: "Campagne" },
  { key: "terrain", label: "Terrain" },
  { key: "equipe", label: "Équipe et contrat" },
] as const;
type View = (typeof VIEWS)[number]["key"];

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const view: View = VIEWS.some((v) => v.key === sp.vue)
    ? (sp.vue as View)
    : "ensemble";
  const village = (sp.village ?? "").slice(0, 150);
  const cropFilter = (sp.culture ?? "").slice(0, 32);
  const workspace = await currentWorkspace();
  if (!workspace) redirect("/espaces");
  // Campagne : celle de la barre latérale (voir lib/campaign.ts).
  const scope = await getCampaignScope();
  const selected = scope?.selected ?? null;

  const api = await getApi();
  const header = { "X-Workspace": workspace };
  const [
    { data: me },
    orgResult,
    membersResult,
    producersResult,
    summaryResult,
  ] = await Promise.all([
    api.GET("/api/v1/me/"),
    api.GET("/api/v1/organization/", { params: { header } }),
    api.GET("/api/v1/memberships/", { params: { header } }),
    api.GET("/api/v1/producers/", { params: { header } }),
    api.GET("/api/v1/parcels/summary/", { params: { header } }),
  ]);
  const alerts =
    (
      await api.GET("/api/v1/zone-alerts/", {
        params: { query: { active: true } },
      })
    ).data?.results ?? [];
  // Lot 21A : le contrat PEST AI de la coopérative (offre, échéance, limites, services).
  const contract = (
    await api.GET("/api/v1/organization/contract/", { params: { header } })
  ).data;
  // Lot 44B : parcelles suivies par satellite (tuile « Parcelles à surveiller »).
  const vegetation = (
    await api.GET("/api/v1/satellite/parcels/", { params: { header } })
  ).data;
  // Lot 21B : ce que le gérant surveille (demandes en attente, retards).
  const oversight = (
    await api.GET("/api/v1/organization/oversight/", { params: { header } })
  ).data;
  if (!me) redirect("/connexion?erreur=session");
  if (!orgResult.data) redirect("/espaces?erreur=acces");

  const org = orgResult.data;
  const roles =
    me.memberships.find((m) => m.workspace === workspace)?.roles ?? [];
  // Organisation PEST AI : l'espace des agronomes qui valident.
  if (org.organization_type === "pest_ai") redirect("/agronome");
  // Lot 43A : une organisation porteuse (ONG, bailleur, institution) a son espace programme.
  if (isCarrier(org.organization_type)) redirect("/programme");
  // Agronome sans rôle de gestion : son espace de travail est l'Espace agronome.
  if (
    roles.includes("agronomist") &&
    !roles.some(
      (r) => r === "organization_admin" || r === "cooperative_manager",
    )
  ) {
    redirect("/agronomie");
  }
  const list = membersResult.data?.results;
  const invitedMembers = list ? list.filter((m) => m.status === "invited") : [];
  const typeLabel =
    ORGANIZATION_TYPE_LABELS[org.organization_type] ?? org.organization_type;
  // null : registre non accessible avec ce rôle.
  const producerCount = producersResult.data
    ? producersResult.data.count
    : null;
  const newProducers = countSince(
    (producersResult.data?.results ?? []).map(
      (p) => p.assignment?.start_date ?? "",
    ),
    7,
  );
  const latestProducers = [...(producersResult.data?.results ?? [])]
    .sort((a, b) =>
      (b.assignment?.start_date ?? "").localeCompare(
        a.assignment?.start_date ?? "",
      ),
    )
    .slice(0, 5);

  // null : parcelles non accessibles avec ce rôle.
  const summary = summaryResult.data ?? null;
  const parcelCount = summary?.count ?? 0;
  const area = summary ? hectares(summary.total_area_m2) : null;

  // Lot 23C : parcours de la campagne choisie (frise) et étape à débloquer.
  const ctx = await loadOrgContext();
  const campaign = selected
    ? (
        await api.GET("/api/v1/campaigns/{id}/", {
          params: { header, path: { id: selected.id } },
        })
      ).data
    : null;
  // Lot 24F : frise chronométrée et « Ce qu'il faut faire maintenant ».
  const line = campaign
    ? await Promise.all([
        loadJourneyInput(ctx, campaign),
        loadCampaignTiming(ctx, campaign.id),
      ]).then(([input, timing]) =>
        timeline(campaignJourney(input), timing.journal, timing.enrolment),
      )
    : null;
  // Lot 46A : graphiques de la campagne, tirés de son bilan (null si non accessible).
  const report = campaign
    ? ((
        await api.GET("/api/v1/campaigns/{id}/report/", {
          params: {
            header,
            path: { id: campaign.id },
            query: {
              ...(village ? { village } : {}),
              ...(cropFilter ? { crop: cropFilter } : {}),
            },
          },
        })
      ).data ?? null)
    : null;
  const journey = line?.steps ?? null;
  const focus = line?.focus ?? null;

  const pending = oversight
    ? oversight.help_open +
      oversight.declarations_pending +
      oversight.diagnostics_waiting
    : 0;
  const late = oversight
    ? oversight.help_late + oversight.declarations_late
    : 0;

  const steps: Step[] = [
    { label: "Créer l'organisation", done: true },
    {
      label: "Inviter l'équipe",
      done: (list?.length ?? 0) > 1,
      href: "/equipe",
    },
    {
      label: "Enregistrer les producteurs",
      done: (producerCount ?? 0) > 0,
      href: "/producteurs",
    },
    {
      label: "Cartographier les parcelles",
      done: parcelCount > 0,
      href: summary ? "/parcelles" : undefined,
    },
  ];

  const tiles: Tile[] = [
    {
      label: "Carte",
      href: "/carte",
      icon: MapIcon,
      value: summary ? String(parcelCount) : "—",
      unit: summary ? `parcelle${parcelCount > 1 ? "s" : ""}` : "",
      hint: !summary
        ? "Non accessible avec votre rôle"
        : summary.to_review
          ? `${summary.to_review} contour${summary.to_review > 1 ? "s" : ""} à vérifier`
          : `${area} ha suivis`,
      warn: Boolean(summary?.to_review),
    },
    {
      label: "Campagne",
      href: campaign ? `/campagnes/${campaign.id}` : "/campagnes",
      icon: CalendarRange,
      value: journey
        ? String(journey.filter((j) => j.state === "done").length)
        : "—",
      unit: journey ? "/ 7 étapes" : "",
      hint: focus
        ? `${focus.label} : ${focus.detail}`
        : campaign
          ? "Campagne à jour"
          : "Choisissez une campagne",
      warn: focus?.state === "blocked",
    },
    {
      label: "Producteurs",
      href: "/producteurs",
      icon: UsersRound,
      value: producerCount === null ? "—" : String(producerCount),
      unit: "",
      hint:
        producerCount === null
          ? "Non accessible avec votre rôle"
          : newProducers
            ? `+${newProducers} cette semaine`
            : "Rattachés à la coopérative",
    },
    {
      label: "Suivi terrain",
      href: "/suivi",
      icon: Radio,
      value: oversight ? String(pending) : "—",
      unit: oversight ? "à traiter" : "",
      hint: !oversight
        ? "Réservé aux gérants"
        : late
          ? `dont ${late} en retard`
          : pending
            ? "Dans les délais"
            : "Rien en attente",
      warn: late > 0,
    },
  ];

  const onboardingLeft = steps.filter((st) => !st.done);
  const hasCharts = Boolean(report && campaign && report.scope.cycles > 0);
  const charts = report && campaign ? { report, id: campaign.id } : null;
  const filtered = Boolean(village || cropFilter);
  const tabHref = (key: View) => {
    const q = new URLSearchParams();
    if (key !== "ensemble") q.set("vue", key);
    if (village) q.set("village", village);
    if (cropFilter) q.set("culture", cropFilter);
    const str = q.toString();
    return `/tableau-de-bord${str ? `?${str}` : ""}`;
  };
  const back = tabHref(view);

  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/tableau-de-bord"
      workspace={{
        name: org.short_name || org.name,
        roleLabel: typeLabel,
        initials: organizationInitials(org.name),
      }}
      user={{
        firstName: me.first_name,
        lastName: me.last_name,
        roleLabel: primaryRoleLabel(roles),
      }}
      breadcrumbs={[org.short_name || org.name, "Accueil"]}
    >
      <PageHeader
        context={
          selected
            ? `${org.short_name || org.name}, ${selected.name}`
            : org.short_name || org.name
        }
        title={`Bonjour ${me.first_name}`}
        description={[
          producerCount !== null
            ? `${producerCount} producteur${producerCount > 1 ? "s" : ""}`
            : "",
          summary
            ? `${parcelCount} parcelle${parcelCount > 1 ? "s" : ""} AgroID`
            : "",
          area ? `${area} ha suivis` : "",
        ]
          .filter(Boolean)
          .join(", ")}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {scope ? (
              <form action="/api/session/campagne" method="post">
                <input type="hidden" name="back" value={back} />
                <AutoSubmitSelect
                  name="campaign"
                  label="Campagne affichée"
                  value={selected?.id ?? "all"}
                  options={[
                    ...scope.options.map((c): [string, string] => [
                      c.id,
                      c.name,
                    ]),
                    ["all", "Toutes les campagnes"],
                  ]}
                />
              </form>
            ) : null}
            {report && campaign ? (
              <form
                action="/tableau-de-bord"
                method="get"
                className="flex flex-wrap gap-2"
              >
                {view !== "ensemble" ? (
                  <input type="hidden" name="vue" value={view} />
                ) : null}
                <AutoSubmitSelect
                  name="village"
                  label="Village"
                  value={village}
                  options={[
                    ["", "Village : tous"],
                    ...report.filters.villages.map((v): [string, string] => [
                      v,
                      v,
                    ]),
                  ]}
                />
                <AutoSubmitSelect
                  name="culture"
                  label="Culture"
                  value={cropFilter}
                  options={[
                    ["", "Culture : toutes"],
                    ...report.filters.crops.map((c): [string, string] => [
                      c.code,
                      c.name,
                    ]),
                  ]}
                />
              </form>
            ) : null}
          </div>
        }
      />

      <nav
        aria-label="Vues de l'accueil"
        className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-2xl bg-canvas p-1 shadow-card"
      >
        {VIEWS.map((v) => (
          <Link
            key={v.key}
            href={tabHref(v.key)}
            aria-current={view === v.key ? "page" : undefined}
            className={cn(
              "rounded-xl px-4 py-2 text-[13px] whitespace-nowrap transition-colors",
              view === v.key
                ? "bg-forest font-bold text-white"
                : "text-muted hover:bg-surface hover:text-ink",
            )}
          >
            {v.label}
          </Link>
        ))}
      </nav>
      {filtered ? (
        <p className="mt-2 text-[12.5px] text-muted">
          Graphiques filtrés :{" "}
          {[
            village,
            report?.filters.crops.find((c) => c.code === cropFilter)?.name,
          ]
            .filter(Boolean)
            .join(", ")}
          .{" "}
          <Link
            href={
              view === "ensemble"
                ? "/tableau-de-bord"
                : `/tableau-de-bord?vue=${view}`
            }
            className="font-semibold text-brand-700 hover:underline"
          >
            Retirer les filtres
          </Link>
        </p>
      ) : null}

      {/* L'urgent, toujours en tête et sur une ligne : ce qui attend et les alertes de zone. */}
      {pending || alerts.length ? (
        <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.75fr)]">
          {pending ? (
            <Link
              href="/suivi"
              className="group flex items-center gap-3 rounded-2xl bg-gold px-4 py-3 text-deep shadow-pop transition-all hover:-translate-y-0.5"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-deep text-gold">
                <BellRing className="size-4" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-[15px] leading-snug font-bold">
                  {pending} chose{pending > 1 ? "s" : ""} demande
                  {pending > 1 ? "nt" : ""} votre attention
                  {late ? ` · dont ${late} en retard` : ""}
                </span>
                <span className="block text-[13px] text-deep/85">
                  Demandes d&apos;aide, récoltes à confirmer et diagnostics
                </span>
              </span>
              <ArrowRight
                className="size-4.5 shrink-0 transition-transform group-hover:translate-x-0.5"
                aria-hidden
              />
            </Link>
          ) : null}
          {alerts.length ? (
            <section
              aria-label="Alertes de zone"
              className={cn("space-y-2", !pending && "lg:col-span-2")}
            >
              {alerts.map((a) => (
                <div
                  key={a.id}
                  role="alert"
                  className={
                    a.level === "danger"
                      ? "rounded-2xl border border-danger/30 bg-danger-bg px-4 py-3 text-danger"
                      : "rounded-2xl border border-gold/40 bg-warning-bg px-4 py-3 text-[#7a4f00]"
                  }
                >
                  <p className="text-[12px] font-bold">
                    {a.level_label} PEST AI · {a.zone_name}
                    {a.crop_name ? ` · ${a.crop_name}` : ""} · jusqu&apos;au{" "}
                    {new Date(a.valid_until).toLocaleDateString("fr-FR")}
                  </p>
                  <p className="mt-0.5 text-[14px] font-bold">{a.title}</p>
                  <p className="mt-0.5 line-clamp-2 text-[13px] leading-5">
                    {a.message}
                  </p>
                </div>
              ))}
            </section>
          ) : null}
        </div>
      ) : null}

      <nav
        aria-label="Accès rapides"
        className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
      >
        {tiles.map((t) => (
          <TileLink key={t.label} tile={t} />
        ))}
      </nav>

      {view === "ensemble" ? (
        <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-4">
            {journey && campaign ? (
              <CampaignOverview
                steps={journey}
                focus={focus}
                campaignId={campaign.id}
                campaignName={campaign.name}
              />
            ) : null}
            {hasCharts && charts ? (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <CropsChartCard report={charts.report} />
                <ProductionChartCard
                  report={charts.report}
                  campaignId={charts.id}
                />
                <PlacesChartCard report={charts.report} />
                <ActivityChartCard report={charts.report} />
              </div>
            ) : null}
          </div>
          <aside className="space-y-4" aria-label="En bref">
            {oversight ? <OversightCard data={oversight} /> : null}
            {vegetation &&
            (vegetation.enabled || vegetation.summary.tracked) ? (
              <VegetationBrief data={vegetation} />
            ) : null}
            {onboardingLeft.length ? <OnboardingBrief steps={steps} /> : null}
            <LatestProducers
              items={latestProducers}
              count={producerCount}
              limit={3}
            />
            {contract ? (
              <ContractCard
                data={contract}
                invited={list ? invitedMembers.length : null}
                compact
              />
            ) : null}
          </aside>
        </div>
      ) : null}

      {view === "campagne" ? (
        <div className="space-y-4">
          {journey ? (
            <CampaignJourney
              className="mt-4"
              steps={journey}
              title={`${campaign?.name} : où en est la campagne`}
            />
          ) : (
            <p className="mt-4 rounded-2xl bg-canvas px-5 py-6 text-center text-[14px] text-muted shadow-card">
              Choisissez une campagne pour voir son parcours.
            </p>
          )}
          {line && campaign ? (
            <CampaignNow
              campaignId={campaign.id}
              campaignStart={campaign.start_date}
              focus={line.focus}
              current={line.current}
              next={line.next}
              journalStarted={line.journalStarted}
              parts={line.parts}
              canManage={ctx.can("campaigns.manage") && !campaign.is_archived}
              closed={campaign.status === "closed"}
              started={line.started}
              back="/tableau-de-bord?vue=campagne"
            />
          ) : null}
          {hasCharts && charts ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <CropsChartCard report={charts.report} />
              <ProductionChartCard
                report={charts.report}
                campaignId={charts.id}
              />
              <PlacesChartCard
                report={charts.report}
                className="lg:col-span-2"
              />
            </div>
          ) : null}
        </div>
      ) : null}

      {view === "terrain" ? (
        <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0 space-y-4">
            {hasCharts && charts ? (
              <ActivityChartCard report={charts.report} />
            ) : null}
            {vegetation &&
            (vegetation.enabled || vegetation.summary.tracked) ? (
              <VegetationWatch data={vegetation} />
            ) : null}
          </div>
          <aside className="space-y-4">
            {oversight ? <OversightCard data={oversight} /> : null}
            <LatestProducers
              items={latestProducers}
              count={producerCount}
              limit={5}
            />
          </aside>
        </div>
      ) : null}

      {view === "equipe" ? (
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-4">
            {contract ? (
              <ContractCard
                data={contract}
                invited={list ? invitedMembers.length : null}
              />
            ) : null}
            {onboardingLeft.length ? <OnboardingBrief steps={steps} /> : null}
          </div>
          <InvitationsCard invited={invitedMembers} visible={Boolean(list)} />
        </div>
      ) : null}
    </AppShell>
  );
}

type Tile = {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  value: string;
  unit: string;
  hint: string;
  warn?: boolean;
};

/** Grande tuile d'accès (comme l'accueil de l'app) : icône, chiffre clé, une ligne d'état. */
function TileLink({ tile }: { tile: Tile }) {
  const Icon = tile.icon;
  return (
    <Link
      href={tile.href}
      className="group flex h-full rounded-xl flex-col gap-2 bg-canvas px-3.5 py-3 transition-all hover:border-forest/40 hover:shadow-md hover:shadow-forest/15 sm:gap-2.5 sm:px-5 sm:py-4"
    >
      <span className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-forest text-gold sm:size-9">
            <Icon className="size-4 sm:size-4.5" aria-hidden />
          </span>
          <span className="tabular truncate font-display text-[20px] leading-none font-bold text-ink sm:text-[24px]">
            {tile.value}
            {tile.unit ? (
              <span className="ml-1 text-[13px] font-medium text-muted sm:ml-1.5 sm:text-[14px]">
                {tile.unit}
              </span>
            ) : null}
          </span>
        </span>
        <ArrowRight
          className="size-3.5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-forest sm:size-4"
          aria-hidden
        />
      </span>

      <span className="flex flex-1 flex-col">
        <span className="block truncate text-[12.5px] font-bold text-ink sm:text-[13.5px]">
          {tile.label}
        </span>
        {tile.hint ? (
          <span
            className={cn(
              "mt-0.5 line-clamp-1 block text-[11.5px] leading-4 sm:text-[12px]",
              tile.warn ? "font-medium text-warning" : "text-muted/80",
            )}
          >
            {tile.hint}
          </span>
        ) : null}
      </span>
    </Link>
  );
}

/** Contrat PEST AI de la coopérative (lot 21A) : ce qu'il lui ouvre et où elle en est. */
/** Lot 21B : ce qui attend une action de l'équipe ; les retards sont mis en avant. */
function OversightCard({
  data,
}: {
  data: {
    help_open: number;
    help_late: number;
    declarations_pending: number;
    declarations_late: number;
    diagnostics_waiting: number;
  };
}) {
  const items = [
    {
      label: "Demandes d'aide en attente",
      count: data.help_open,
      late: data.help_late,
      lateLabel: "depuis plus de 48 h",
      href: "/demandes-aide",
    },
    {
      label: "Récoltes et travaux à confirmer",
      count: data.declarations_pending,
      late: data.declarations_late,
      lateLabel: "depuis plus de 3 jours",
      href: "/demandes-aide",
    },
    {
      label: "Diagnostics en attente d'agronome",
      count: data.diagnostics_waiting,
      late: 0,
      lateLabel: "",
      href: "/diagnostics",
    },
  ];
  const quiet = items.every((i) => i.count === 0);
  return (
    <Card className="px-5 py-4">
      <p className="font-display text-[16px] font-semibold">À surveiller</p>
      {quiet ? (
        <p className="mt-2 text-[13.5px] text-muted">
          Rien en attente : l&apos;équipe est à jour.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {items.map((i) => (
            <li key={i.label}>
              <Link
                href={i.href}
                className="-mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 hover:bg-surface"
              >
                <span className="text-[14px]">
                  {i.label}
                  {i.late ? (
                    <span className="block text-[12.5px] font-semibold text-[#8a5a00]">
                      dont {i.late.toLocaleString("fr-FR")} {i.lateLabel}
                    </span>
                  ) : null}
                </span>
                <span className="tabular font-mono text-[15px] font-semibold">
                  {i.count.toLocaleString("fr-FR")}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function ContractCard({
  data,
  invited = null,
  compact = false,
}: {
  invited?: number | null;
  /** En bref (colonne de droite) : sans la liste des services. */
  compact?: boolean;
  data: {
    contract: {
      offer_name: string;
      status: string;
      start_date: string;
      end_date?: string | null;
      max_producers?: number | null;
      max_agents?: number | null;
      max_hectares?: string | null;
      services_detail: { code: string; label: string }[];
    } | null;
    usage: { producers: number; agents: number; hectares: string };
    warnings: string[];
  };
}) {
  const c = data.contract;
  const line = (
    label: string,
    used: number,
    max: number | string | null | undefined,
  ) =>
    `${used.toLocaleString("fr-FR")}${max !== null && max !== undefined ? ` / ${Number(max).toLocaleString("fr-FR")}` : ""} ${label}`;
  return (
    <Card className="px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-display text-[16px] font-semibold">
          {c ? `Contrat PEST AI · ${c.offer_name}` : "Contrat PEST AI"}
        </p>
        {c ? (
          <span className="text-[13px] text-muted">
            du {formatDate(c.start_date)}
            {c.end_date
              ? ` au ${formatDate(c.end_date)}`
              : ", sans date de fin"}
          </span>
        ) : null}
      </div>
      {c ? (
        <>
          <p className="mt-2 text-[13.5px] text-muted">
            {line("producteurs", data.usage.producers, c.max_producers)} ·{" "}
            {line("agents terrain", data.usage.agents, c.max_agents)} ·{" "}
            {line("ha suivis", Number(data.usage.hectares), c.max_hectares)}
          </p>
          {!compact && c.services_detail.length ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {c.services_detail.map((s) => (
                <span
                  key={s.code}
                  className="rounded-full bg-brand-50 px-2.5 py-1 text-[12px] font-semibold text-forest"
                >
                  {s.label}
                </span>
              ))}
            </div>
          ) : null}
        </>
      ) : null}
      {invited ? (
        <p className="mt-2 text-[13px] text-muted">
          <Link
            href="/tableau-de-bord?vue=equipe"
            className="font-semibold text-brand-700 hover:underline"
          >
            {invited} invitation{invited > 1 ? "s" : ""} en attente
          </Link>
        </p>
      ) : null}
      {data.warnings.length ? (
        <ul className="mt-3 space-y-1 text-[13px] font-semibold text-[#8a5a00]">
          {data.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      ) : null}
    </Card>
  );
}
