import {
  CircleAlert,
  FileSignature,
  RefreshCw,
  ScrollText,
  Users,
} from "lucide-react";
import type { Metadata } from "next";
import type * as React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AppShell, PageHeader, Stat, StatRow } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { ADMIN_NAV } from "@/lib/navigation";
import { formatDate, organizationInitials } from "@/lib/spaces";

import {
  AmendContractDialog,
  CancelContractDialog,
  ChangeOfferDialog,
  ContractDocument,
  ContractHistory,
  SignContractDialog,
} from "./contract-dialogs";

type Opened = {
  context: string;
  title: string;
  description?: string;
  node: React.ReactNode;
};

export const metadata: Metadata = {
  title: "Contrats · Console d'administration",
};

const STATUS: Record<
  string,
  { label: string; tone: "success" | "warning" | "neutral" | "danger" }
> = {
  active: { label: "En cours", tone: "success" },
  expiring: { label: "Fin proche", tone: "warning" },
  upcoming: { label: "À venir", tone: "neutral" },
  ended: { label: "Terminé", tone: "danger" },
  cancelled: { label: "Annulé", tone: "neutral" },
};

function Gauge({
  label,
  used,
  max,
}: {
  label: string;
  used: number;
  max: number | string | null | undefined;
}) {
  const limit = max === null || max === undefined ? null : Number(max);
  const over = limit !== null && used > limit;
  const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-2 text-[12.5px]">
        <span className="text-muted">{label}</span>
        <span className={over ? "font-semibold text-danger" : "font-semibold"}>
          {used.toLocaleString("fr-FR")}
          {limit !== null ? ` / ${limit.toLocaleString("fr-FR")}` : ""}
        </span>
      </div>
      {limit !== null ? (
        <div
          className="mt-1 h-1.5 overflow-hidden rounded-full bg-subtle"
          aria-hidden
        >
          <div
            className={over ? "h-full bg-danger" : "h-full bg-forest"}
            style={{ width: `${over ? 100 : pct}%` }}
          />
        </div>
      ) : (
        <p className="text-[11.5px] text-muted">sans limite</p>
      )}
    </div>
  );
}

/** Contrats PEST AI – coopérative (lot 21A) : une ligne par organisation, contrat en cours,
 * utilisation au regard des limites, alertes (fin proche, limite dépassée, sans contrat). */
export default async function ContractsPage({
  searchParams,
}: {
  searchParams: Promise<{ formulaire?: string }>;
}) {
  // Lot 35 : un formulaire de la console s'ouvre en page entière (?formulaire=…).
  const formulaire = (await searchParams).formulaire ?? "";
  const api = await getApi();
  const { data: me } = await api.GET("/api/v1/me/");
  if (!me) redirect("/connexion?erreur=session");
  if (!me.is_platform_admin) redirect("/espaces?erreur=acces");
  const [
    { data: rows },
    { data: offers },
    { data: services },
    { data: renewalRows },
  ] = await Promise.all([
    api.GET("/api/v1/platform/contracts/"),
    api.GET("/api/v1/platform/offers/"),
    api.GET("/api/v1/platform/services/"),
    // Lot 24H : coopératives dont le contrat ne couvre pas la prochaine campagne de leur zone.
    api.GET("/api/v1/platform/renewals/"),
  ]);
  const renewals = renewalRows ?? [];
  const list = rows ?? [];
  const active = (offers ?? []).filter((o) => o.status === "active");
  const withContract = list.filter(
    (r) =>
      r.contract &&
      ["active", "expiring", "upcoming"].includes(r.contract.status),
  );
  const alerts = list.filter((r) => r.warnings.length);

  const signing = list.find((r) => r.organization.id === formulaire);
  const opened: Opened | null = signing
    ? {
        context: "Contrats",
        title: `Contrat avec ${signing.organization.name}`,
        description:
          "Les conditions de l'offre sont recopiées dans le contrat ; vous pouvez les ajuster pour cette coopérative.",
        node: (
          <SignContractDialog
            organization={signing.organization.id}
            organizationName={signing.organization.name}
            offers={active.map((o) => ({
              ...o,
              max_hectares: o.max_hectares ?? null,
            }))}
            services={services ?? []}
            page={{ back: "/admin/contrats" }}
          />
        ),
      }
    : null;

  return (
    <AppShell
      nav={ADMIN_NAV}
      activeHref="/admin/contrats"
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
      breadcrumbs={["Console d'administration", "Contrats"]}
      spaceLabel="Console Admin"
      search={null}
    >
      {opened ? (
        <>
          <PageHeader
            context={opened.context}
            title={opened.title}
            description={opened.description}
          />
          {opened.node}
        </>
      ) : (
        <>
          <PageHeader
            context="Plateforme PEST AI · Console d'administration"
            title="Contrats des coopératives"
            description="Le contrat de chaque organisation avec PEST AI : offre, dates, limites, services, document signé."
            actions={
              <Button asChild variant="secondary">
                <Link href="/admin/offres">Gérer les offres</Link>
              </Button>
            }
          />
          <StatRow>
            <Stat
              label="Organisations"
              icon={Users}
              value={String(list.length)}
            />
            <Stat
              label="Sous contrat"
              icon={FileSignature}
              valueTone="success"
              value={String(withContract.length)}
            />
            <Stat
              label="À regarder"
              icon={CircleAlert}
              iconTone="gold"
              valueTone={alerts.length ? "warning" : undefined}
              value={String(alerts.length)}
              hint="fin proche, limite, sans contrat"
            />
            <Stat
              label="Offres proposées"
              icon={ScrollText}
              iconTone="night"
              value={String(active.length)}
            />
          </StatRow>
          {!active.length ? (
            <Card className="mt-5 rounded-2xl px-5 py-4 text-[14px]">
              Aucune offre proposée : créez d&apos;abord une offre dans{" "}
              <Link
                href="/admin/offres"
                className="font-semibold text-forest underline"
              >
                Offres
              </Link>{" "}
              pour signer un contrat.
            </Card>
          ) : null}
          {renewals.length ? (
            <section
              aria-label="À renouveler"
              className="mt-5 rounded-2xl border border-gold/50 bg-gold/10 p-5"
            >
              <h2 className="flex items-center gap-2 text-[17px] font-bold">
                <RefreshCw className="size-4" aria-hidden />À renouveler pour la
                prochaine campagne ({renewals.length})
              </h2>
              <p className="mt-1 text-[13.5px] text-muted">
                Une campagne type est publiée pour leur zone, mais leur contrat
                ne la couvre pas : elles ne peuvent pas créer cette campagne
                tant que le nouveau contrat n’est pas signé.
              </p>
              <ul className="mt-3 divide-y divide-gold/30">
                {renewals.map((r) => (
                  <li
                    key={`${r.organization.id}-${r.reference.id}`}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold">{r.organization.name}</p>
                      <p className="text-[13px] text-muted">
                        {r.reference.name} · ouverture le{" "}
                        {formatDate(r.reference.start_date)} ·{" "}
                        {r.reference.window.label}
                      </p>
                      <p className="text-[13px]">
                        {r.reason}
                        {r.last_contract
                          ? ` Dernier contrat : ${r.last_contract.offer_name}, ${r.last_contract.seasons_used}${r.last_contract.seasons ? ` / ${r.last_contract.seasons}` : ""} campagne(s).`
                          : ""}
                      </p>
                    </div>
                    <Button asChild size="sm">
                      <Link
                        href={`/admin/organisations/${r.organization.id}?onglet=contrat`}
                      >
                        Renouveler le contrat
                      </Link>
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <div className="mt-5 space-y-3">
            {list.map((r) => {
              const c = r.contract;
              const status = c ? (STATUS[c.status] ?? STATUS.active) : null;
              return (
                <Card key={r.organization.id} className="rounded-2xl px-5 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-subtle font-display text-[12px] font-bold">
                        {organizationInitials(r.organization.name)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[15px] font-semibold">
                          {r.organization.name}
                        </p>
                        <p className="text-[13px] text-muted">
                          {c
                            ? `${c.offer_name} · du ${formatDate(c.start_date)}${c.end_date ? ` au ${formatDate(c.end_date)}` : ", sans date de fin"}`
                            : "Sans contrat PEST AI"}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {status ? (
                        <StatusPill tone={status.tone}>
                          {status.label}
                        </StatusPill>
                      ) : (
                        <StatusPill tone="warning">Sans contrat</StatusPill>
                      )}
                      {!c || ["ended", "cancelled"].includes(c.status) ? (
                        <SignContractDialog
                          organization={r.organization.id}
                          organizationName={r.organization.name}
                          offers={active.map((o) => ({
                            ...o,
                            max_hectares: o.max_hectares ?? null,
                          }))}
                          services={services ?? []}
                          href={`/admin/contrats?formulaire=${r.organization.id}`}
                        />
                      ) : null}
                    </div>
                  </div>
                  <div className="mt-4 grid gap-4 sm:grid-cols-3">
                    <Gauge
                      label="Producteurs"
                      used={r.usage.producers}
                      max={c?.max_producers}
                    />
                    <Gauge
                      label="Agents terrain"
                      used={r.usage.agents}
                      max={c?.max_agents}
                    />
                    <Gauge
                      label="Hectares suivis"
                      used={Number(r.usage.hectares)}
                      max={c?.max_hectares}
                    />
                  </div>
                  {c?.services_detail.length ? (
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
                  {r.warnings.length ? (
                    <ul className="mt-3 space-y-1 text-[13px] font-semibold text-[#8a5a00]">
                      {r.warnings.map((w) => (
                        <li key={w} className="flex items-center gap-1.5">
                          <CircleAlert className="size-4" aria-hidden />
                          {w}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {c && !["cancelled"].includes(c.status) ? (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                      <span className="text-[12.5px] text-muted">
                        {c.signatory
                          ? `Signé par ${c.signatory}`
                          : "Signataire non indiqué"}
                        {c.signed_on ? ` le ${formatDate(c.signed_on)}` : ""}
                      </span>
                      <span className="flex flex-wrap items-center gap-2">
                        <ContractDocument
                          id={c.id}
                          name={
                            c.has_document
                              ? c.document_name || "contrat.pdf"
                              : null
                          }
                        />
                        {["active", "expiring", "upcoming"].includes(c.status) ? (
                          <>
                            <AmendContractDialog
                              contract={{ ...c, max_hectares: c.max_hectares ?? null }}
                              services={services ?? []}
                            />
                            <ChangeOfferDialog
                              contract={{ ...c, max_hectares: c.max_hectares ?? null }}
                              offers={active.map((o) => ({
                                ...o,
                                max_hectares: o.max_hectares ?? null,
                              }))}
                              services={services ?? []}
                            />
                          </>
                        ) : null}
                        <CancelContractDialog id={c.id} />
                      </span>
                    </div>
                  ) : null}
                  {c ? (
                    <ContractHistory
                      changes={c.changes}
                      replaces={c.replaces_offer_name ? `${c.replaces_offer_name}` : null}
                    />
                  ) : null}
                </Card>
              );
            })}
          </div>
        </>
      )}
    </AppShell>
  );
}
