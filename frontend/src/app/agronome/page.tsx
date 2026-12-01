import {
  ArrowRight,
  BookOpen,
  Clock,
  Inbox,
  Leaf,
  RotateCcw,
  TriangleAlert,
  UserRound,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { getKnowledgeAccess } from "@/lib/knowledge";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Mon travail · Agronome" };

/**
 * Tableau de bord de l'agronome PEST AI : ses demandes de diagnostic (proposées selon ses
 * zones et cultures), la file commune, les fiches de la base à valider pour lui, ses chiffres.
 */
export default async function AgronomistHomePage() {
  const access = await getKnowledgeAccess();
  if (!access.can_view) redirect("/tableau-de-bord");
  const ctx = await loadOrgContext();
  const api = await getApi();
  const [summary, me, crops, zones] = await Promise.all([
    api.GET("/api/v1/agronomist/summary/"),
    api.GET("/api/v1/agronomist/me/"),
    api.GET("/api/v1/knowledge/crops/"),
    api.GET("/api/v1/knowledge/zones/"),
  ]);
  const s = summary.data;
  const profile = me.data;
  const cropName = Object.fromEntries(
    (crops.data ?? []).map((c) => [c.code, c.name_fr]),
  );
  const zoneName = Object.fromEntries(
    (zones.data ?? []).map((z) => [z.code, z.name]),
  );
  const specialties = [
    ...(profile?.zones ?? []).map((z) => zoneName[z] ?? z),
    ...(profile?.crops ?? []).map((c) => cropName[c] ?? c),
  ];
  const reviewer = profile?.is_reviewer ?? false;

  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/agronome"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "Mon travail"]}
      search={null}
    >
      <PageHeader
        context={profile?.title || "Agronome"}
        title={`Bonjour ${ctx.shell.user.firstName}`}
        description={
          specialties.length
            ? `Vous suivez : ${specialties.join(", ")}. Les demandes de vos coopératives, puis de ces zones et cultures, vous sont proposées en premier.`
            : "Vos zones et cultures ne sont pas encore renseignées : demandez à l'administration PEST AI de les ajouter, pour recevoir les demandes qui vous concernent."
        }
      />

      {s ? (
        <>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <Tile
              href="/diagnostics?assignee=me"
              icon={UserRound}
              label="Pour moi"
              value={s.to_review_mine}
              hint="demandes proposées ou prises"
              strong={s.to_review_mine > 0}
            />
            <Tile
              href="/diagnostics?assignee=none"
              icon={Inbox}
              label="File commune"
              value={s.to_review_unassigned}
              hint="sans agronome attribué"
            />
            <Tile
              href="/diagnostics?statut=followups"
              icon={RotateCcw}
              label="Suivis à faire"
              value={s.followups_due}
              hint="réponses d'il y a 7 jours"
              tone={s.followups_due ? "warning" : undefined}
            />
            <Tile
              href="/diagnostics"
              icon={TriangleAlert}
              label="Gravité forte"
              value={s.urgent}
              hint="à traiter en priorité"
              tone={s.urgent ? "warning" : undefined}
            />
            <Tile
              href="/diagnostics"
              icon={Clock}
              label="Plus ancienne attente"
              value={s.oldest_waiting_hours ?? 0}
              unit="h"
              hint={
                s.oldest_waiting_hours === null
                  ? "aucune demande en attente"
                  : "depuis la demande"
              }
              tone={(s.oldest_waiting_hours ?? 0) >= 24 ? "warning" : undefined}
            />
          </div>

          {reviewer ? (
            <Card className="mt-5 p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-[17px]">Mes coopératives</h2>
                <span className="text-[12.5px] text-muted">
                  Vous êtes leur agronome référent : leurs demandes vous
                  arrivent en premier, et vous consultez leur espace.
                </span>
              </div>
              {s.organizations.length === 0 ? (
                <p className="mt-3 rounded-xl bg-surface px-4 py-4 text-[13.5px] text-muted">
                  Aucune coopérative ne vous est encore confiée :
                  l&apos;administration PEST AI les attribue depuis la console
                  (Agronomes → Spécialités).
                </p>
              ) : (
                <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {s.organizations.map((o) => (
                    <li
                      key={o.id}
                      className="rounded-xl border border-line px-4 py-3"
                    >
                      <p className="truncate text-[14px] font-semibold">
                        {o.name}
                      </p>
                      <p className="mt-1 text-[13px] text-muted">
                        <span
                          className={cn(
                            "font-semibold",
                            o.to_review ? "text-ink" : "",
                          )}
                        >
                          {o.to_review} demande{o.to_review > 1 ? "s" : ""} en
                          attente
                        </span>
                        {" · "}
                        {o.validated_30d} répondue
                        {o.validated_30d > 1 ? "s" : ""} en 30 jours
                      </p>
                      <form
                        action="/api/session/workspace"
                        method="post"
                        className="mt-2.5"
                      >
                        <input
                          type="hidden"
                          name="workspace"
                          value={`org:${o.id}`}
                        />
                        <button
                          type="submit"
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line-strong px-3 text-[13px] font-bold hover:bg-surface"
                        >
                          Parcelles et fiches{" "}
                          <ArrowRight className="size-3.5" aria-hidden />
                        </button>
                      </form>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ) : null}

          <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <Card className="p-6">
              <div className="flex items-start gap-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-deep text-gold">
                  <BookOpen className="size-6" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-[17px]">
                    Base de connaissances à valider
                  </h2>
                  <p className="mt-1 text-[14px] text-muted">
                    {s.knowledge_to_review_mine} fiche
                    {s.knowledge_to_review_mine > 1 ? "s" : ""} pour vos
                    cultures et zones, {s.knowledge_to_review_total} au total.
                    Seul ce qui est validé sert à l&apos;IA et aux réponses.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link
                      href="/connaissances?statut=to_review&mes=1"
                      className="inline-flex h-10 items-center gap-2 rounded-xl bg-deep px-4 text-[14px] font-bold text-white hover:bg-forest"
                    >
                      Mes fiches à valider{" "}
                      <ArrowRight className="size-4" aria-hidden />
                    </Link>
                    <Link
                      href="/connaissances?statut=to_review"
                      className="inline-flex h-10 items-center rounded-xl border border-line-strong px-4 text-[14px] font-bold hover:bg-surface"
                    >
                      Toutes
                    </Link>
                  </div>
                </div>
              </div>
            </Card>

            <Card className="p-6">
              <h2 className="text-[17px]">Mes 30 derniers jours</h2>
              <dl className="mt-4 grid grid-cols-3 gap-3">
                <Figure
                  label="Demandes tranchées"
                  value={String(s.reviewed_30d)}
                />
                <Figure
                  label="Délai médian"
                  value={
                    s.median_response_hours === null
                      ? "—"
                      : `${s.median_response_hours} h`
                  }
                />
                <Figure
                  label="Accord avec l'IA"
                  value={
                    s.ai_agreement_rate === null
                      ? "—"
                      : `${Math.round(s.ai_agreement_rate * 100)} %`
                  }
                />
              </dl>
              <p className="mt-4 text-[12.5px] text-muted">
                Accord avec l&apos;IA : part des réponses où vous avez retenu sa
                première proposition. Il mesure sa fiabilité, pas la vôtre.
              </p>
            </Card>
          </div>

          {!reviewer ? (
            <p className="mt-5 flex items-center gap-2 rounded-xl bg-surface px-4 py-3 text-[13.5px] text-muted">
              <Leaf className="size-4" aria-hidden /> Vous consultez : la
              validation est réservée aux agronomes affectés à PEST AI.
            </p>
          ) : null}
        </>
      ) : (
        <Card className="mt-6 p-6 text-[14px] text-muted">
          Tableau de bord indisponible pour le moment.
        </Card>
      )}
    </AppShell>
  );
}

function Tile({
  href,
  icon: Icon,
  label,
  value,
  unit,
  hint,
  strong,
  tone,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  unit?: string;
  hint: string;
  strong?: boolean;
  tone?: "warning";
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group flex flex-col justify-between gap-4 rounded-2xl p-5 shadow-card transition-shadow hover:shadow-pop",
        strong ? "bg-deep text-white" : "bg-canvas",
      )}
    >
      <span className="flex items-center justify-between">
        <span
          className={cn(
            "text-[14px] font-bold",
            strong ? "text-white/80" : "text-muted",
          )}
        >
          {label}
        </span>
        <Icon
          className={cn(
            "size-5",
            strong ? "text-gold" : tone ? "text-[#b07d00]" : "text-forest",
          )}
          aria-hidden
        />
      </span>
      <span>
        <span
          className={cn(
            "tabular block font-mono text-[34px] leading-none font-semibold",
            strong ? "text-gold" : tone ? "text-[#b07d00]" : "",
          )}
        >
          {value}
          {unit ? <span className="ml-1 text-[18px]">{unit}</span> : null}
        </span>
        <span
          className={cn(
            "mt-1.5 block text-[13px]",
            strong ? "text-white/70" : "text-muted",
          )}
        >
          {hint}
        </span>
      </span>
    </Link>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-surface p-3">
      <dt className="text-[12px] font-bold text-muted">{label}</dt>
      <dd className="tabular mt-1 font-mono text-[22px] font-semibold">
        {value}
      </dd>
    </div>
  );
}
