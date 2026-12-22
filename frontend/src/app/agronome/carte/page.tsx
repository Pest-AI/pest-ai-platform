import { Siren, SlidersHorizontal } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { AutoSubmitSelect } from "@/components/auto-submit-select";
import { ParcelMap } from "@/components/parcel-map";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { getKnowledgeAccess } from "@/lib/knowledge";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";
import { type Bbox, padBbox } from "@/lib/parcels";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Carte · Agronome" };

const DEFAULT_VIEW = { center: [-15.6, 15.4] as [number, number], zoom: 7 };
const UUID = /^[0-9a-f-]{36}$/i;
const CODE = /^[a-z_]{1,32}$/;

/**
 * Lot 25C : carte de l'agronome. Les parcelles de ses coopératives, colorées par culture en
 * place ; la couche « Surveillance » entoure celles qui ont un diagnostic en attente. Au clic :
 * répondre au diagnostic, ou ouvrir la fiche AgroID dans l'espace de la coopérative.
 */
export default async function AgronomistMapPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const access = await getKnowledgeAccess();
  if (!access.can_view) redirect("/tableau-de-bord");
  const sp = await searchParams;
  const org = UUID.test(sp.org ?? "") ? (sp.org as string) : "";
  const crop = CODE.test(sp.culture ?? "") ? (sp.culture as string) : "";
  const alerts = sp.surveillance !== "non";
  const ctx = await loadOrgContext();
  const api = await getApi();
  const { data, response } = await api.GET("/api/v1/agronomist/map/", {
    params: {
      query: { organization: org || undefined, crop: crop || undefined },
    },
  });
  if (response.status === 400) redirect("/agronome/carte");

  const params: Record<string, string> = {};
  if (org) params.org = org;
  if (crop) params.culture = crop;
  const toggle = new URLSearchParams(params);
  if (alerts) toggle.set("surveillance", "non");
  const hectares = (data?.area_m2 ?? 0) / 10_000;
  const coops = data?.organizations.length ?? 0;
  const filtered = Boolean(org || crop);

  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/agronome/carte"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "Carte"]}
      search={null}
    >
      <PageHeader
        context={
          data
            ? `${coops} coopérative${coops > 1 ? "s" : ""} · ${data.parcels.toLocaleString("fr-FR")} parcelle${data.parcels > 1 ? "s" : ""} · ${hectares.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} ha${filtered ? " dans ce périmètre" : ""}`
            : undefined
        }
        title="Carte de mes coopératives"
        description={
          data?.alerts
            ? `${data.alerts} parcelle${data.alerts > 1 ? "s ont" : " a"} un diagnostic en attente : couche Surveillance.`
            : "Aucun diagnostic en attente sur vos parcelles."
        }
        actions={
          <Link
            href="/surveillance"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-gold px-5 text-[14px] font-bold text-deep hover:brightness-95"
          >
            <Siren className="size-4" aria-hidden /> Foyers et alertes de zone
          </Link>
        }
      />

      {!data ? (
        <Card className="p-6 text-[14px] text-muted">
          La carte est indisponible pour le moment. Rechargez la page dans un
          instant.
        </Card>
      ) : coops === 0 ? (
        <Card className="p-6 text-[14px] text-muted">
          Aucune coopérative ne vous est encore confiée : leurs parcelles
          s&apos;afficheront ici dès que l&apos;administration PEST AI vous
          désigne agronome référent.
        </Card>
      ) : (
        <>
          <form
            action="/agronome/carte"
            className="mb-4 flex flex-wrap items-center gap-2"
            aria-label="Filtres"
          >
            <span className="mr-1 inline-flex items-center gap-1.5 text-[13px] font-semibold">
              <SlidersHorizontal className="size-4 text-leaf" aria-hidden />
              Filtres
            </span>
            {alerts ? null : (
              <input type="hidden" name="surveillance" value="non" />
            )}
            <AutoSubmitSelect
              name="org"
              label="Coopérative"
              value={org}
              options={[
                ["", "Coopérative : toutes"],
                ...data.organizations.map((o): [string, string] => [
                  o.value,
                  `${o.label} (${o.parcels})`,
                ]),
              ]}
            />
            <AutoSubmitSelect
              name="culture"
              label="Culture"
              value={crop}
              options={[
                ["", "Culture : toutes"],
                ...data.crops.map((c): [string, string] => [
                  c.value,
                  `${c.label} (${c.parcels})`,
                ]),
              ]}
            />
            <Link
              href={`/agronome/carte${toggle.size ? `?${toggle}` : ""}`}
              aria-pressed={alerts}
              className={cn(
                "inline-flex h-9 items-center gap-2 rounded-full border px-3 text-[13px] font-semibold",
                alerts
                  ? "border-danger/30 bg-danger-bg text-danger"
                  : "border-line-strong bg-canvas text-muted hover:bg-surface",
              )}
            >
              <span
                className={cn(
                  "size-2.5 rounded-full",
                  alerts ? "bg-danger" : "bg-line-strong",
                )}
                aria-hidden
              />
              Surveillance : {alerts ? "affichée" : "masquée"}
            </Link>
            {filtered ? (
              <Link
                href={
                  alerts
                    ? "/agronome/carte"
                    : "/agronome/carte?surveillance=non"
                }
                className="text-[13px] font-bold text-brand-700 hover:underline"
              >
                Toutes mes parcelles
              </Link>
            ) : null}
          </form>

          <ParcelMap
            key={JSON.stringify(params)}
            view={DEFAULT_VIEW}
            fitBbox={
              data.bbox?.length === 4 ? padBbox(data.bbox as Bbox) : null
            }
            total={data.parcels}
            emptyLabel={
              filtered
                ? "Aucune parcelle dans ce périmètre"
                : "Aucune parcelle cartographiée dans vos coopératives"
            }
            network={{
              source: "/agronome/carte/parcelles",
              params,
              crops: data.crops.map((c) => c.label),
              popup: "agronomist",
              alerts,
            }}
            heightClass="h-[560px] sm:h-[640px] lg:h-[calc(100vh-300px)] lg:min-h-[560px]"
          />
        </>
      )}
    </AppShell>
  );
}
