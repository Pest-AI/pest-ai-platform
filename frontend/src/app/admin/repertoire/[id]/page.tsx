import {
  ArrowUpRight,
  Building2,
  CalendarDays,
  Coins,
  FileText,
  Hash,
  MapPin,
  Phone,
  PhoneOff,
  Sprout,
  UserRound,
  UsersRound,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type * as React from "react";

import { AppShell, PageHeader } from "@/components/app-shell";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { ADMIN_NAV } from "@/lib/navigation";
import { formatPhone } from "@/lib/phone";
import {
  ACTIVITY_LABELS,
  formatCapital,
  prospectInitials,
  sectorLabel,
  shortName,
  stageInfo,
} from "@/lib/prospects";
import { formatDate } from "@/lib/spaces";
import { cn } from "@/lib/utils";

import { ActivityForm } from "./activity-form";
import { DetailsDialog } from "./details-dialog";
import { FollowUpForm } from "./follow-up-form";
import { StageStepper } from "./stage-stepper";

type Opened = { context: string; title: string; description?: string; node: React.ReactNode };

export const metadata: Metadata = {
  title: "Fiche coopérative · Répertoire · Console d'administration",
};

const UUID = /^[0-9a-f-]{36}$/;

function dateTime(iso: string) {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Dakar",
  }).format(new Date(iso));
}

export default async function ProspectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ formulaire?: string }>;
}) {
  // Lot 35 : un formulaire de la console s'ouvre en page entière (?formulaire=…).
  const formulaire = (await searchParams).formulaire ?? "";
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const api = await getApi();
  const { data: me } = await api.GET("/api/v1/me/");
  if (!me) redirect("/connexion?erreur=session");
  if (!me.is_platform_admin) redirect("/espaces?erreur=acces");

  const [{ data: p, response }, { data: summary }] = await Promise.all([
    api.GET("/api/v1/platform/prospects/{id}/", { params: { path: { id } } }),
    api.GET("/api/v1/platform/prospects/summary/"),
  ]);
  if (response.status === 403) redirect("/espaces?erreur=acces");
  if (!p) notFound();

  const stage = stageInfo(p.stage);
  const place = [p.commune?.name ?? p.commune_name, p.department_name].filter(Boolean).join(", ");
  const contacts = p.activities.filter((a) => ["call", "visit", "meeting"].includes(a.kind)).length;
  const canCall = Boolean(p.phone) && !p.do_not_contact;

  const opened: Opened | null =
    formulaire === "fiche"
      ? {
          context: p.name,
          title: "Modifier la fiche",
          description:
            "Corrigez ce que l'équipe a appris sur le terrain. Chaque modification est notée au journal.",
          node: <DetailsDialog prospect={p} page={{ back: `/admin/repertoire/${p.id}` }} />,
        }
      : null;

  return (
    <AppShell
      nav={ADMIN_NAV}
      activeHref="/admin/repertoire"
      workspace={{ name: "Console d'administration", roleLabel: "Plateforme PEST AI", initials: "PA", dark: true }}
      user={{ firstName: me.first_name, lastName: me.last_name, roleLabel: "Super-admin" }}
      breadcrumbs={["Console d'administration", "Répertoire", shortName(p.name)]}
      spaceLabel="Console Admin"
      search={null}
    >
      {opened ? (
        <>
          <PageHeader context={opened.context} title={opened.title} description={opened.description} />
          {opened.node}
        </>
      ) : (
      <>
      <PageHeader
        back={{ href: "/admin/repertoire", label: "Répertoire des coopératives" }}
        overline={sectorLabel(p.sector)}
        title={shortName(p.name)}
        description={
          <>
            {p.name !== shortName(p.name) ? <span className="block">{p.name}</span> : null}
            <span className="block">
              {place || "Localité non indiquée"}
              {p.registered_on ? ` · immatriculée le ${formatDate(p.registered_on)}` : ""}
            </span>
          </>
        }
        actions={
          <>
            {canCall ? (
              <Button asChild variant="secondary">
                <a href={`tel:${p.phone}`}>
                  <Phone aria-hidden />
                  Appeler
                </a>
              </Button>
            ) : null}
            {p.organization ? (
              <Button asChild variant="gold">
                <Link href={`/admin/organisations/${p.organization.id}`}>
                  Voir l&apos;organisation
                  <ArrowUpRight aria-hidden />
                </Link>
              </Button>
            ) : (
              <Button asChild variant="gold">
                <Link href={`/admin/organisations/ouvrir?prospect=${p.id}`}>
                  <Building2 aria-hidden />
                  Ouvrir sur PEST AI
                </Link>
              </Button>
            )}
          </>
        }
      />

      {p.do_not_contact ? (
        <Alert tone="warning" className="mb-4">
          Ne plus appeler cette coopérative
          {p.phone_note ? ` : la source indique « ${p.phone_note} » à la place du numéro.` : "."}{" "}
          Mettez le contact à jour avant de la relancer.
        </Alert>
      ) : null}

      <StageStepper id={p.id} stage={p.stage} hasOrganization={Boolean(p.organization)} />

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-5">
          <Card className="rounded-2xl p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-[16px] font-bold">Noter un échange</h2>
              <p className="text-[12px] text-muted">
                {contacts ? `${contacts} échange${contacts > 1 ? "s" : ""}` : "Aucun échange pour l'instant"}
                {p.last_contact_at ? ` · dernier le ${formatDate(p.last_contact_at)}` : ""}
              </p>
            </div>
            <ActivityForm id={p.id} />
          </Card>

          <Card className="rounded-2xl p-5">
            <h2 className="font-display text-[16px] font-bold">Journal</h2>
            <ol className="relative mt-4 space-y-5 before:absolute before:top-2 before:bottom-2 before:left-[15px] before:w-px before:bg-line">
              {p.activities.map((a) => {
                const to = a.to_stage ? stageInfo(a.to_stage) : null;
                const contact = ["call", "visit", "meeting"].includes(a.kind);
                return (
                  <li key={a.id} className="relative flex gap-3.5">
                    <span
                      className={cn(
                        "relative z-10 grid size-8 shrink-0 place-items-center rounded-full border-4 border-canvas",
                        contact ? "bg-forest text-white" : to ? to.soft : "bg-subtle text-muted",
                      )}
                      aria-hidden
                    >
                      <span className="size-2 rounded-full bg-current" />
                    </span>
                    <div className="min-w-0 flex-1 pt-1">
                      <p className="text-[13px] font-semibold">
                        {a.kind === "stage" && to
                          ? `${a.from_stage ? `${stageInfo(a.from_stage).label} → ` : ""}${to.label}`
                          : ACTIVITY_LABELS[a.kind] ?? a.kind}
                      </p>
                      <p className="text-[12px] text-muted">
                        {dateTime(a.occurred_at)}
                        {a.author ? ` · ${a.author.first_name} ${a.author.last_name}` : ""}
                      </p>
                      {a.body ? (
                        <p
                          className={cn(
                            "mt-1.5 text-[14px] leading-[21px] whitespace-pre-line",
                            contact || a.kind === "note" ? "rounded-xl bg-surface px-3.5 py-2.5 text-ink" : "text-muted",
                          )}
                        >
                          {a.kind === "update" ? `Modifié : ${a.body}` : a.body}
                        </p>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ol>
          </Card>
        </div>

        <aside className="space-y-5">
          <Card className="rounded-2xl p-5">
            <div className="flex items-center gap-3">
              <span className="grid size-12 place-items-center rounded-2xl bg-brand-50 font-display text-[14px] font-bold text-forest">
                {prospectInitials(p.name)}
              </span>
              <div className="min-w-0">
                <p className="text-[12px] font-semibold text-muted">Étape actuelle</p>
                <span className={cn("mt-0.5 inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold", stage.soft)}>
                  {stage.label}
                </span>
              </div>
            </div>
            {p.organization ? (
              <Link
                href={`/admin/organisations/${p.organization.id}`}
                className="mt-4 flex items-center justify-between rounded-xl bg-brand-50 px-3.5 py-3 text-[13px] font-semibold text-forest hover:bg-brand-100"
              >
                <span className="truncate">{p.organization.name}</span>
                <ArrowUpRight className="size-4 shrink-0" aria-hidden />
              </Link>
            ) : null}
          </Card>

          <Card className="rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[15px] font-bold">Président·e</h2>
              <DetailsDialog prospect={p} href={`/admin/repertoire/${p.id}?formulaire=fiche`} />
            </div>
            <dl className="mt-3 space-y-3 text-[14px]">
              <Row icon={UserRound} label="Nom">
                {p.president_name || "Non indiqué"}
                {p.president_sex ? (
                  <span className="ml-1.5 text-[12px] text-muted">{p.president_sex === "F" ? "Femme" : "Homme"}</span>
                ) : null}
              </Row>
              <Row icon={p.do_not_contact ? PhoneOff : Phone} label="Téléphone">
                {p.phone ? (
                  canCall ? (
                    <a href={`tel:${p.phone}`} className="tabular font-mono font-semibold text-forest hover:underline">
                      {formatPhone(p.phone)}
                    </a>
                  ) : (
                    <span className="tabular font-mono">{formatPhone(p.phone)}</span>
                  )
                ) : (
                  <span className="text-muted">{p.phone_note ? `« ${p.phone_note} »` : "Sans numéro"}</span>
                )}
              </Row>
            </dl>
          </Card>

          <Card className="rounded-2xl p-5">
            <h2 className="font-display text-[15px] font-bold">Suivi</h2>
            <FollowUpForm prospect={p} team={summary?.team ?? []} />
          </Card>

          <Card className="rounded-2xl p-5">
            <h2 className="font-display text-[15px] font-bold">Coopérative</h2>
            <dl className="mt-3 space-y-3 text-[14px]">
              <Row icon={Sprout} label="Filière">
                {sectorLabel(p.sector)}
                {p.sector_label && p.sector_label.toLowerCase() !== sectorLabel(p.sector).toLowerCase() ? (
                  <span className="block text-[12px] text-muted">Au registre : {p.sector_label}</span>
                ) : null}
              </Row>
              <Row icon={MapPin} label="Localité">
                {place || "Non indiquée"}
                {!p.commune && p.commune_name ? (
                  <span className="block text-[12px] text-muted">Village ou lieu-dit, hors liste des communes</span>
                ) : null}
                {p.address ? <span className="block text-[12px] text-muted">Siège : {p.address}</span> : null}
              </Row>
              <Row icon={Coins} label="Capital">{formatCapital(p.capital_fcfa)}</Row>
              <Row icon={UsersRound} label="Membres">
                {p.members_count ?? <span className="text-muted">À demander</span>}
              </Row>
              <Row icon={CalendarDays} label="Immatriculation">
                {p.registered_on ? formatDate(p.registered_on) : "—"}
              </Row>
              {p.registry_ref ? <Row icon={Hash} label="N° au registre">{p.registry_ref}</Row> : null}
              {p.purpose ? (
                <Row icon={FileText} label="Objet social">
                  <span className="text-[13px] leading-5">{p.purpose}</span>
                </Row>
              ) : null}
            </dl>
            <p className="mt-4 border-t border-line pt-3 text-[12px] text-muted">
              Source : {p.source}, ajoutée le {formatDate(p.created_at)}. Données réservées à l&apos;équipe PEST AI.
            </p>
          </Card>
        </aside>
      </div>
      </>
      )}
    </AppShell>
  );
}

function Row({
  icon: Icon,
  label,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
      <div className="min-w-0">
        <dt className="text-[12px] text-muted">{label}</dt>
        <dd className="mt-0.5 font-medium break-words">{children}</dd>
      </div>
    </div>
  );
}
