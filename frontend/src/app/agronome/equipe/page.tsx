import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { getKnowledgeAccess } from "@/lib/knowledge";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";
import { cn } from "@/lib/utils";

import { DesignateForm } from "./designate-form";

export const metadata: Metadata = { title: "Équipe agronomique · Agronome" };

/**
 * Lot 26B : équipe agronomique, réservée aux agronomes principaux. Qui suit quelle coopérative,
 * les invitations en attente, les cultures de chacun ; les coopératives sans référent, avec
 * l'invitation d'un agronome. Créer le compte d'un agronome reste dans la console.
 */
export default async function TeamPage() {
  const access = await getKnowledgeAccess();
  if (!access.can_view) redirect("/tableau-de-bord");
  const ctx = await loadOrgContext();
  const api = await getApi();
  const { data, response } = await api.GET("/api/v1/agronomist/team/");
  const shell = {
    nav: COOPERATIVE_NAV,
    activeHref: "/agronome/equipe",
    workspace: ctx.shell.workspace,
    user: ctx.shell.user,
    breadcrumbs: [ctx.shell.workspace.name, "Équipe agronomique"],
    search: null,
  };

  if (!data) {
    return (
      <AppShell {...shell}>
        <PageHeader context="Agronomie PEST AI" title="Équipe agronomique" />
        <Card className="p-6 text-[14px] text-muted">
          {response.status === 403
            ? "Cette page est réservée aux agronomes principaux."
            : "L'équipe n'a pas pu être chargée. Rechargez la page dans un instant."}
        </Card>
      </AppShell>
    );
  }

  const principals = data.members.filter((m) => m.principal);
  const agronomists = data.members.map((m) => ({ id: m.id, name: m.name }));

  return (
    <AppShell {...shell}>
      <PageHeader
        context={`Agronomes principaux : ${principals.map((m) => m.name.split(" ")[0]).join(", ") || "aucun"}`}
        title="Équipe agronomique"
        description="Qui suit quelle coopérative, et quelles cultures chacun valide dans la base."
      />

      <Card className="rounded-[26px] p-0">
        <div className="hidden grid-cols-[minmax(0,1.2fr)_8rem_minmax(0,1.6fr)_minmax(0,1fr)] gap-4 border-b border-line px-6 py-3 text-[12px] font-bold text-muted md:grid">
          <span>Agronome</span>
          <span>Niveau</span>
          <span>Coopératives suivies</span>
          <span>Cultures</span>
        </div>
        <ul>
          {data.members.map((m) => (
            <li
              key={m.id}
              className="grid gap-3 border-b border-line px-6 py-4 last:border-0 md:grid-cols-[minmax(0,1.2fr)_8rem_minmax(0,1.6fr)_minmax(0,1fr)] md:items-center md:gap-4"
            >
              <span className="min-w-0">
                <span className="block truncate text-[14px] font-semibold">
                  {m.name}
                </span>
                {m.title ? (
                  <span className="block truncate text-[12.5px] text-muted">
                    {m.title}
                  </span>
                ) : null}
              </span>
              <span>
                <span
                  className={cn(
                    "rounded-full px-3 py-1 text-[12px] font-bold",
                    m.principal ? "bg-gold text-deep" : "bg-subtle text-ink",
                  )}
                >
                  {m.principal ? "Principal" : "Agronome"}
                </span>
              </span>
              <span className="flex flex-wrap gap-1.5">
                {m.organizations.map((o) => (
                  <span
                    key={o.id}
                    className="rounded-full bg-subtle px-3 py-1 text-[12.5px]"
                  >
                    {o.name}
                  </span>
                ))}
                {m.invitations.map((o) => (
                  <span
                    key={o.id}
                    className="rounded-full bg-warning-bg px-3 py-1 text-[12.5px] font-semibold text-[#8a5a00]"
                  >
                    Invitation en attente : {o.name}
                  </span>
                ))}
                {m.principal ? (
                  <span className="text-[12.5px] text-muted">
                    + toutes en lecture
                  </span>
                ) : m.organizations.length + m.invitations.length === 0 ? (
                  <span className="text-[12.5px] text-muted">
                    Aucune pour l&apos;instant
                  </span>
                ) : null}
              </span>
              <span className="flex flex-wrap gap-1.5">
                {m.crops.length ? (
                  m.crops.map((c) => (
                    <span
                      key={c}
                      className="rounded-full bg-brand-50 px-3 py-1 text-[12.5px] text-forest"
                    >
                      {c}
                    </span>
                  ))
                ) : (
                  <span className="text-[12.5px] text-muted">
                    À renseigner (console)
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <Card className="rounded-[26px] p-6">
          <h2 className="text-[16px]">Coopératives sans référent</h2>
          {data.without_lead.length === 0 ? (
            <p className="mt-3 rounded-xl bg-surface px-4 py-3 text-[13.5px] text-muted">
              Toutes les coopératives ouvertes ont un agronome référent.
            </p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {data.without_lead.map((o) => (
                <li
                  key={o.id}
                  className="flex flex-wrap items-center gap-3 rounded-xl bg-warning-bg px-4 py-3"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-semibold">
                      {o.name}
                    </span>
                    <span className="block text-[12.5px] text-muted">
                      Ses diagnostics vont aux agronomes principaux en
                      attendant.
                    </span>
                  </span>
                  <DesignateForm
                    organization={o.id}
                    agronomists={agronomists}
                  />
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="rounded-[26px] p-6">
          <h2 className="text-[16px]">Règles de l&apos;équipe</h2>
          <ul className="mt-2 space-y-2 text-[13.5px] text-muted">
            <li>
              Un agronome voit seulement les coopératives qu&apos;il a rejointes
              (invitation acceptée).
            </li>
            <li>
              Un agronome principal voit toutes les coopératives et reçoit les
              demandes sans référent.
            </li>
            <li>
              Désigner un agronome lui envoie une invitation ; s&apos;il refuse,
              vous êtes prévenus.
            </li>
            <li>
              Créer un compte d&apos;agronome ou changer son niveau se fait dans
              la console (Agronomes).
            </li>
          </ul>
        </Card>
      </div>
    </AppShell>
  );
}
