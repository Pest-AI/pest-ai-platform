import { Layers } from "lucide-react";
import type { Metadata } from "next";
import type * as React from "react";
import { redirect } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { ADMIN_NAV } from "@/lib/navigation";

import { BILLING } from "@/lib/offers";

import { OfferEmblem } from "@/components/offer-emblem";

import { OfferDialog } from "./offer-dialog";
import { RetireButton } from "./retire-button";

type Opened = {
  context: string;
  title: string;
  description?: string;
  node: React.ReactNode;
};

export const metadata: Metadata = {
  title: "Offres · Console d'administration",
};

const limit = (value: number | string | null | undefined, unit: string) =>
  value === null || value === undefined || value === ""
    ? `${unit} : sans limite`
    : `${unit} : ${Number(value).toLocaleString("fr-FR")}`;

/** Catalogue des offres PEST AI (lot 21A) : vide au départ, rempli par la console. */
export default async function OffersPage({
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
  const [{ data: allOffers }, { data: services }] = await Promise.all([
    api.GET("/api/v1/platform/offers/"),
    api.GET("/api/v1/platform/services/"),
  ]);
  // Lot 31 : un élément retiré disparaît des listes (il reste en base pour l'historique).
  const offers = (allOffers ?? []).filter((o) => o.status !== "retired");
  const catalog = services ?? [];
  const label = Object.fromEntries(catalog.map((s) => [s.code, s.label]));
  const billing = Object.fromEntries(BILLING) as Record<string, string>;

  const editing = offers.find((o) => o.id === formulaire);
  const back = { back: "/admin/offres" };
  const opened: Opened | null =
    formulaire === "nouvelle"
      ? {
          context: "Offres PEST AI",
          title: "Nouvelle offre",
          description:
            "Une offre modifiée ne change pas les contrats déjà signés : ils gardent leurs conditions.",
          node: <OfferDialog services={catalog} page={back} />,
        }
      : editing
        ? {
            context: "Offres PEST AI",
            title: `Offre « ${editing.name} »`,
            description:
              "Une offre modifiée ne change pas les contrats déjà signés : ils gardent leurs conditions.",
            node: (
              <OfferDialog
                offer={{
                  ...editing,
                  max_hectares: editing.max_hectares ?? null,
                }}
                services={catalog}
                page={back}
              />
            ),
          }
        : null;

  return (
    <AppShell
      nav={ADMIN_NAV}
      activeHref="/admin/offres"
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
      breadcrumbs={["Console d'administration", "Offres"]}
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
            title="Offres PEST AI"
            description="Ce que chaque offre ouvre à une coopérative : durée, limites, services. Un contrat recopie l'offre à sa signature."
            actions={
              <OfferDialog
                services={catalog}
                href="/admin/offres?formulaire=nouvelle"
              />
            }
          />
          {!offers.length ? (
            <Card className="mt-5 px-6 py-14 text-center">
              <Layers className="mx-auto size-8 text-muted" aria-hidden />
              <p className="mt-3 font-display text-[16px] font-semibold">
                Aucune offre pour l&apos;instant
              </p>
              <p className="mt-1 text-[13px] text-muted">
                Créez la première (par exemple « Pilote ») : durée en saisons,
                limites, services inclus.
              </p>
            </Card>
          ) : (
            <div className="mt-5 grid gap-4 lg:grid-cols-2">
              {offers.map((o) => (
                <Card key={o.id} className="rounded-2xl px-5 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                    <OfferEmblem code={o.code} brand={o.brand || o.name} className="size-11 shrink-0" />
                    <div className="min-w-0">
                      <p className="font-display text-[18px] font-semibold">
                        {o.brand ? `${o.brand} · ${o.name}` : o.name}
                      </p>
                      <p className="font-mono text-[12px] text-muted">
                        {o.code}
                      </p>
                    </div>
                    </div>
                    <StatusPill
                      tone={o.status === "active" ? "success" : "neutral"}
                    >
                      {o.status === "active" ? "Proposée" : "Retirée"}
                    </StatusPill>
                  </div>
                  {o.on_website !== undefined ? (
                    <p className="mt-1 text-[12.5px] text-muted">
                      {o.on_website ? (o.is_available ? "Présentée sur le site" : "Sur le site, « bientôt disponible »") : "Non présentée sur le site"}
                    </p>
                  ) : null}
                  {o.description ? (
                    <p className="mt-2 text-[14px]">{o.description}</p>
                  ) : null}
                  <ul className="mt-3 grid gap-1 text-[13.5px] text-muted sm:grid-cols-2">
                    <li>
                      {o.duration_seasons
                        ? `${o.duration_seasons} saison${o.duration_seasons > 1 ? "s" : ""}`
                        : "Sans durée fixe"}
                    </li>
                    <li>{limit(o.max_producers, "Producteurs")}</li>
                    <li>{limit(o.max_agents, "Agents")}</li>
                    <li>{limit(o.max_hectares, "Hectares")}</li>
                    <li>
                      {o.coop_can_add_producers
                        ? "La coopérative ajoute ses producteurs"
                        : "Producteurs enrôlés par PEST AI"}
                    </li>
                    <li>
                      {o.price_fcfa === null || o.price_fcfa === undefined
                        ? "Prix non précisé"
                        : `${o.price_fcfa.toLocaleString("fr-FR")} FCFA`}
                      {o.billing_period
                        ? ` · ${billing[o.billing_period] ?? o.billing_period}`
                        : ""}
                    </li>
                  </ul>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {(o.services ?? []).length ? (
                      o.services?.map((s) => (
                        <span
                          key={s}
                          className="rounded-full bg-brand-50 px-2.5 py-1 text-[12px] font-semibold text-forest"
                        >
                          {label[s] ?? s}
                        </span>
                      ))
                    ) : (
                      <span className="text-[12.5px] text-muted">
                        Aucun service inclus
                      </span>
                    )}
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3">
                    <span className="text-[12.5px] text-muted">
                      {o.contracts} contrat{o.contracts > 1 ? "s" : ""} en cours
                    </span>
                    <span className="flex gap-2">
                      {o.status === "active" ? (
                        <RetireButton id={o.id} />
                      ) : null}
                      <OfferDialog
                        offer={{ ...o, max_hectares: o.max_hectares ?? null }}
                        services={catalog}
                        href={`/admin/offres?formulaire=${o.id}`}
                      />
                    </span>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
