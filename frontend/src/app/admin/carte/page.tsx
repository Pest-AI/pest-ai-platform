import { SlidersHorizontal } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { AutoSubmitSelect } from "@/components/auto-submit-select";
import { ParcelMap } from "@/components/parcel-map";
import { getApi } from "@/lib/api/client";
import { ADMIN_NAV } from "@/lib/navigation";
import { isFiltered, overviewFilters } from "@/lib/overview";
import { type Bbox, padBbox } from "@/lib/parcels";

export const metadata: Metadata = { title: "Carte · Console d'administration" };

const DEFAULT_VIEW = { center: [-15.6, 15.4] as [number, number], zoom: 7 };

/**
 * Carte du réseau (lot 24D) : toutes les parcelles suivies par les organisations, colorées par
 * culture en place (ou par statut AgroID), avec les filtres de la vue d'ensemble. Au clic :
 * organisation et culture, lien vers la fiche de l'organisation. Rien de nominatif.
 */
export default async function NetworkMapPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const filters = overviewFilters(await searchParams);
  const api = await getApi();
  const { data: me } = await api.GET("/api/v1/me/");
  if (!me) redirect("/connexion?erreur=session");
  if (!me.is_platform_admin) redirect("/espaces?erreur=acces");

  const { data, response } = await api.GET("/api/v1/platform/overview/", {
    params: { query: filters },
  });
  if (response.status === 403) redirect("/espaces?erreur=acces");
  if (response.status === 400) redirect("/admin/carte");
  if (!data) throw new Error("Carte indisponible");
  const { totals, options, crops } = data;
  const orgOptions = options.organizations.filter(
    (o) => !filters.organization_type || o.group === filters.organization_type,
  );
  const fitBbox =
    totals.bbox?.length === 4 ? padBbox(totals.bbox as Bbox) : null;
  // Légende : les cultures en place dans le périmètre, puis les autres cultures connues.
  const cropNames = [
    ...new Set([
      ...crops.map((c) => c.name),
      ...options.crops.map((c) => c.label),
    ]),
  ];
  const params: Record<string, string> = {};
  if (filters.organization_type) params.type = filters.organization_type;
  if (filters.organization) params.org = filters.organization;
  if (filters.zone) params.zone = filters.zone;
  if (filters.crop) params.culture = filters.crop;
  const hectares = totals.area_m2 / 10_000;

  return (
    <AppShell
      nav={ADMIN_NAV}
      activeHref="/admin/carte"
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
      breadcrumbs={["Console d'administration", "Carte"]}
      spaceLabel="Console Admin"
      search={null}
    >
      <PageHeader
        context="Plateforme PEST AI · Console d'administration"
        title="Carte du réseau"
        description={`${totals.parcels.toLocaleString("fr-FR")} parcelle${totals.parcels > 1 ? "s" : ""} suivie${totals.parcels > 1 ? "s" : ""}, ${hectares.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} ha${isFiltered(filters) ? " dans ce périmètre" : " sur tout le réseau"}.`}
      />

      <form
        action="/admin/carte"
        className="mb-4 flex flex-wrap items-center gap-2"
        aria-label="Filtres"
      >
        <span className="mr-1 inline-flex items-center gap-1.5 text-[13px] font-semibold">
          <SlidersHorizontal className="size-4 text-leaf" aria-hidden />
          Filtres
        </span>
        <AutoSubmitSelect
          name="type"
          label="Type d'organisation"
          value={filters.organization_type ?? ""}
          options={[
            ["", "Type : tous"],
            ...options.organization_types.map((o): [string, string] => [
              o.value,
              o.label,
            ]),
          ]}
        />
        <AutoSubmitSelect
          name="org"
          label="Organisation"
          value={
            orgOptions.some((o) => o.value === filters.organization)
              ? (filters.organization ?? "")
              : ""
          }
          options={[
            ["", "Organisation : toutes"],
            ...orgOptions.map((o): [string, string] => [o.value, o.label]),
          ]}
        />
        <AutoSubmitSelect
          name="zone"
          label="Zone"
          value={filters.zone ?? ""}
          options={[
            ["", "Zone : toutes"],
            ...options.zones.map((o): [string, string] => [o.value, o.label]),
          ]}
        />
        <AutoSubmitSelect
          name="culture"
          label="Culture"
          value={filters.crop ?? ""}
          options={[
            ["", "Culture : toutes"],
            ...options.crops.map((o): [string, string] => [o.value, o.label]),
          ]}
        />
        {isFiltered(filters) ? (
          <Link
            href="/admin/carte"
            className="text-[13px] font-bold text-brand-700 hover:underline"
          >
            Tout le réseau
          </Link>
        ) : null}
      </form>

      <ParcelMap
        key={JSON.stringify(params)}
        view={DEFAULT_VIEW}
        fitBbox={fitBbox}
        total={totals.parcels}
        emptyLabel={
          isFiltered(filters)
            ? "Aucune parcelle dans ce périmètre"
            : "Aucune parcelle cartographiée dans le réseau"
        }
        network={{ source: "/admin/carte/parcelles", params, crops: cropNames }}
        heightClass="h-[560px] sm:h-[640px] lg:h-[calc(100vh-300px)] lg:min-h-[560px]"
      />
    </AppShell>
  );
}
