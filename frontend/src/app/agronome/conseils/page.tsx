import { Megaphone, Users } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { AutoSubmitSelect } from "@/components/auto-submit-select";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { getKnowledgeAccess } from "@/lib/knowledge";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";
import { cn } from "@/lib/utils";

import { AdviceForm } from "./advice-form";

export const metadata: Metadata = { title: "Conseils · Agronome" };

const UUID = /^[0-9a-f-]{36}$/i;
const CODE = /^[a-z_]{1,32}$/;
const DATE = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  timeZone: "Africa/Dakar",
});

/**
 * Lot 25D et 25E : l'agronome écrit ou enregistre (message vocal) un conseil pour les producteurs d'une de ses coopératives (une
 * culture ou toutes). Il arrive dans leur app : notification, puis en tête de leurs conseils
 * pendant 14 jours. Envoyé directement (choix du 15/12/2026).
 */
export default async function AdvicePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const access = await getKnowledgeAccess();
  if (!access.can_view) redirect("/tableau-de-bord");
  const sp = await searchParams;
  const ctx = await loadOrgContext();
  const api = await getApi();
  const [coops, crops, sent] = await Promise.all([
    api.GET("/api/v1/agronomist/organizations/"),
    api.GET("/api/v1/knowledge/crops/"),
    api.GET("/api/v1/agronomist/advice/"),
  ]);
  const orgs = (coops.data ?? [])
    .map((c) => ({ id: c.id, name: c.name }))
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const org =
    UUID.test(sp.org ?? "") && orgs.some((o) => o.id === sp.org)
      ? (sp.org as string)
      : (orgs[0]?.id ?? "");
  const cropList = (crops.data ?? []).filter((c) => c.is_active);
  const crop =
    CODE.test(sp.culture ?? "") && cropList.some((c) => c.code === sp.culture)
      ? (sp.culture as string)
      : "";
  const audience = org
    ? (
        await api.GET("/api/v1/agronomist/advice/audience/", {
          params: { query: { organization: org, crop: crop || undefined } },
        })
      ).data
    : undefined;
  const history = sent.data ?? [];
  const without = audience ? audience.producers - audience.with_app : 0;

  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/agronome/conseils"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "Conseils"]}
      search={null}
    >
      <PageHeader
        context="Agronome PEST AI"
        title="Conseils aux producteurs"
        description="Écrivez ou enregistrez un conseil pour les producteurs d'une de vos coopératives. Il arrive dans leur app et reste en tête de leurs conseils pendant 14 jours."
      />

      {orgs.length === 0 ? (
        <Card className="p-6 text-[14px] text-muted">
          Aucune coopérative ne vous est encore confiée : vous pourrez écrire à
          leurs producteurs dès que l&apos;administration PEST AI vous désigne
          agronome référent.
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <Card className="rounded-[26px] p-6">
            <h2 className="text-[16px]">Nouveau conseil</h2>
            <form
              action="/agronome/conseils"
              className="mt-4 flex flex-wrap items-center gap-2"
              aria-label="Destinataires"
            >
              <AutoSubmitSelect
                name="org"
                label="Coopérative"
                value={org}
                options={orgs.map((o): [string, string] => [o.id, o.name])}
              />
              <AutoSubmitSelect
                name="culture"
                label="Culture"
                value={crop}
                options={[
                  ["", "Toutes les cultures"],
                  ...cropList.map((c): [string, string] => [c.code, c.name_fr]),
                ]}
              />
            </form>
            <p
              className={cn(
                "mt-3 flex items-start gap-2 rounded-xl px-4 py-3 text-[13.5px]",
                audience?.with_app ? "bg-brand-50" : "bg-warning-bg",
              )}
            >
              <Users className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                {!audience
                  ? "Destinataires indisponibles pour le moment."
                  : audience.producers === 0
                    ? crop
                      ? "Aucun producteur de cette coopérative ne cultive cette culture en ce moment."
                      : "Aucun producteur n'est encore rattaché à cette coopérative."
                    : audience.with_app === 0
                      ? `${audience.producers} producteur${audience.producers > 1 ? "s" : ""} visé${audience.producers > 1 ? "s" : ""}, mais aucun n'a l'app : le conseil ne serait reçu par personne.`
                      : `${audience.with_app} producteur${audience.with_app > 1 ? "s" : ""} le recevr${audience.with_app > 1 ? "ont dans leur" : "a dans son"} app${without ? ` ; ${without} sans compte ne le recevr${without > 1 ? "ont" : "a"} pas` : ""}.`}
              </span>
            </p>
            <div className="mt-4">
              <AdviceForm
                organization={org}
                crop={crop}
                disabled={!audience?.with_app}
              />
            </div>
          </Card>

          <Card className="rounded-[26px] p-6">
            <h2 className="text-[16px]">Mes conseils envoyés</h2>
            {history.length === 0 ? (
              <p className="mt-3 rounded-xl bg-surface px-4 py-3 text-[13.5px] text-muted">
                Aucun conseil envoyé pour le moment.
              </p>
            ) : (
              <ul className="mt-3 flex flex-col gap-2">
                {history.map((a) => (
                  <li key={a.id} className="rounded-xl bg-surface px-4 py-3">
                    <div className="flex items-start gap-3">
                      <Megaphone
                        className="mt-0.5 size-4 shrink-0 text-forest"
                        aria-hidden
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[14px] font-semibold">{a.title}</p>
                        {a.text ? (
                          <p className="mt-0.5 text-[13px] whitespace-pre-line">
                            {a.text}
                          </p>
                        ) : null}
                        {a.has_audio ? (
                          <audio
                            controls
                            preload="none"
                            src={`/agronome/conseils/${a.id}/audio`}
                            className="mt-2 h-9 w-full max-w-sm"
                          >
                            <track kind="captions" />
                          </audio>
                        ) : null}
                        <p className="mt-1.5 text-[12px] text-muted">
                          {a.organization_name}
                          {a.crop_name ? ` · ${a.crop_name.toLowerCase()}` : ""}
                          {" · "}
                          {DATE.format(new Date(a.created_at))} · reçu par{" "}
                          {a.recipients} producteur{a.recipients > 1 ? "s" : ""}
                        </p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </AppShell>
  );
}
