import { CircleCheck, CircleX, UserCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AppShell, PageHeader, Stat, StatRow } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";
import { cn } from "@/lib/utils";

import { decideEnrolment } from "../../actions";

export const metadata: Metadata = { title: "Ré-enrôlement" };

const FILTERS = [
  ["a-confirmer", "À confirmer"],
  ["continuent", "Continuent"],
  ["arretent", "Ne continuent pas"],
  ["tous", "Tous"],
] as const;

/**
 * Ré-enrôlement d'une campagne (lot 24J) : qui continue, qui ne continue pas, les nouveaux.
 * L'agent le fait surtout depuis l'app terrain (hors ligne possible) ; ici, la coopérative suit
 * et PEST AI peut confirmer. Parcelles et AgroID suivent le producteur.
 */
export default async function CampaignEnrolmentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ filtre?: string; erreur?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const ctx = await loadOrgContext();
  const [campaignResult, rosterResult] = await Promise.all([
    ctx.api.GET("/api/v1/campaigns/{id}/", {
      params: { header: ctx.header, path: { id } },
    }),
    ctx.api.GET("/api/v1/campaigns/{id}/enrolment/", {
      params: { header: ctx.header, path: { id } },
    }),
  ]);
  const campaign = campaignResult.data;
  const roster = rosterResult.data;
  if (!campaign || !roster) notFound();
  const filter = FILTERS.some(([v]) => v === sp.filtre)
    ? sp.filtre!
    : "a-confirmer";
  const rows = roster.producers.filter((r) =>
    filter === "a-confirmer"
      ? r.status === "pending"
      : filter === "continuent"
        ? r.status === "enrolled"
        : filter === "arretent"
          ? r.status === "left"
          : true,
  );
  const canDecide =
    ctx.can("producers.create") &&
    campaign.status !== "closed" &&
    !campaign.is_archived;
  const c = roster.counts;

  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/campagnes"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[
        ctx.shell.workspace.name,
        "Campagnes",
        campaign.name,
        "Ré-enrôlement",
      ]}
    >
      <PageHeader
        back={{ href: `/campagnes/${campaign.id}`, label: campaign.name }}
        title="Ré-enrôlement"
        description={
          roster.previous_campaign
            ? `Qui continue depuis « ${roster.previous_campaign.name} », qui ne continue pas, et les nouveaux. Parcelles et AgroID suivent le producteur.`
            : "Première campagne de la coopérative : confirmez les producteurs enrôlés."
        }
      />
      <StatRow>
        <Stat
          label="Ré-enrôlés"
          icon={UserCheck}
          valueTone="success"
          value={String(c.returning)}
          hint={
            c.previous ? `sur ${c.previous} participants` : undefined
          }
        />
        <Stat label="Nouveaux" icon={UserCheck} value={String(c.new)} />
        <Stat label="Ne continuent pas" icon={CircleX} value={String(c.left)} />
        <Stat
          label="À confirmer"
          icon={CircleCheck}
          iconTone="gold"
          valueTone={c.pending ? "warning" : undefined}
          value={String(c.pending)}
          hint="depuis l'app terrain"
        />
      </StatRow>

      {sp.erreur ? (
        <p
          role="alert"
          className="mt-4 rounded-xl bg-danger/10 px-4 py-3 text-[14px] text-danger"
        >
          {sp.erreur === "1" ? "Décision non enregistrée." : sp.erreur}
        </p>
      ) : null}

      <div className="mt-5 flex flex-wrap gap-2">
        {FILTERS.map(([value, label]) => (
          <Link
            key={value}
            href={`/campagnes/${campaign.id}/enrolement?filtre=${value}`}
            aria-current={value === filter ? "page" : undefined}
            className={cn(
              "rounded-full border px-4 py-2 text-[14px] font-semibold",
              value === filter
                ? "border-forest bg-forest text-white"
                : "border-line-strong hover:border-forest/40",
            )}
          >
            {label}
          </Link>
        ))}
      </div>

      <Card className="mt-4 overflow-hidden p-0">
        {rows.length ? (
          <ul className="divide-y divide-line">
            {rows.map((r) => {
              const name =
                `${r.producer.first_name} ${r.producer.last_name}`.trim();
              return (
                <li
                  key={r.producer.id}
                  className="flex flex-wrap items-center gap-3 px-5 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/producteurs/${r.producer.id}`}
                      className="font-semibold hover:text-forest hover:underline"
                    >
                      {name}
                    </Link>
                    <p className="text-[13px] text-muted">
                      {[
                        r.producer.locality,
                        r.producer.section,
                        `${r.parcels} parcelle${r.parcels > 1 ? "s" : ""}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <StatusPill tone="neutral">
                    {r.previous ? "Campagne d'avant" : "Nouveau"}
                  </StatusPill>
                  <StatusPill
                    tone={
                      r.status === "enrolled"
                        ? "success"
                        : r.status === "left"
                          ? "danger"
                          : "warning"
                    }
                  >
                    {r.status === "enrolled"
                      ? "Continue"
                      : r.status === "left"
                        ? "Ne continue pas"
                        : "À confirmer"}
                  </StatusPill>
                  {canDecide ? (
                    <form action={decideEnrolment} className="flex gap-2">
                      <input
                        type="hidden"
                        name="campaign_id"
                        value={campaign.id}
                      />
                      <input
                        type="hidden"
                        name="producer"
                        value={r.producer.id}
                      />
                      <input type="hidden" name="filtre" value={filter} />
                      {r.status !== "enrolled" ? (
                        <Button
                          type="submit"
                          name="decision"
                          value="enrolled"
                          size="sm"
                        >
                          Continue
                        </Button>
                      ) : null}
                      {r.status !== "left" ? (
                        <Button
                          type="submit"
                          name="decision"
                          value="left"
                          size="sm"
                          variant="secondary"
                        >
                          Ne continue pas
                        </Button>
                      ) : null}
                    </form>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="px-5 py-8 text-center text-[14px] text-muted">
            {filter === "a-confirmer"
              ? "Tout le monde est confirmé."
              : "Aucun producteur dans cette liste."}
          </p>
        )}
      </Card>
    </AppShell>
  );
}
