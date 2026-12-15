import { ArrowRight, Map } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { getKnowledgeAccess } from "@/lib/knowledge";
import {
  type Badge,
  type CoopCard,
  badge,
  counters,
  gauges,
  headline,
  primaryAction,
  stageLine,
  yourTask,
} from "@/lib/my-cooperatives";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Mes coopératives · Agronome" };

/**
 * Lot 25A : les coopératives dont l'agronome PEST AI est le référent, une carte chacune.
 * Celles où il doit agir (étape Préparation) viennent d'abord, encadrées en or.
 */
export default async function MyCooperativesPage() {
  const access = await getKnowledgeAccess();
  if (!access.can_view) redirect("/tableau-de-bord");
  const ctx = await loadOrgContext();
  const api = await getApi();
  const [list, me, crops, zones] = await Promise.all([
    api.GET("/api/v1/agronomist/organizations/"),
    api.GET("/api/v1/agronomist/me/"),
    api.GET("/api/v1/knowledge/crops/"),
    api.GET("/api/v1/knowledge/zones/"),
  ]);
  const cards = list.data ?? [];
  const profile = me.data;
  const cropName = Object.fromEntries(
    (crops.data ?? []).map((c) => [c.code, c.name_fr.toLowerCase()]),
  );
  const zoneName = Object.fromEntries(
    (zones.data ?? []).map((z) => [z.code, z.name]),
  );
  const followed = [
    (profile?.zones ?? []).map((z) => zoneName[z] ?? z).join(" et "),
    (profile?.crops ?? []).map((c) => cropName[c] ?? c).join(", "),
  ].filter(Boolean);
  const context = [profile?.title || "Agronome PEST AI", ...followed].join(
    " · ",
  );

  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/agronome/cooperatives"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "Mes coopératives"]}
      search={null}
    >
      <PageHeader
        context={context}
        title="Mes coopératives"
        description={headline(cards)}
        actions={
          cards.length ? (
            <Link
              href="/agronome/carte"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-gold px-5 text-[14px] font-bold text-deep hover:brightness-95"
            >
              <Map className="size-4" aria-hidden /> Voir sur la carte
            </Link>
          ) : null
        }
      />

      {list.error ? (
        <Card className="p-6 text-[14px] text-muted">
          Vos coopératives n&apos;ont pas pu être chargées. Rechargez la page
          dans un instant.
        </Card>
      ) : cards.length === 0 ? (
        <Card className="p-6 text-[14px] text-muted">
          Aucune coopérative ne vous est encore confiée : l&apos;administration
          PEST AI vous désigne agronome référent depuis la console (Agronomes,
          puis Spécialités). Elles apparaîtront ici.
        </Card>
      ) : (
        <ul className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
          {cards.map((c) => (
            <li key={c.id}>
              <CoopCardView card={c} />
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  );
}

const BADGE: Record<Badge["tone"], string> = {
  gold: "bg-gold text-deep",
  warning: "bg-warning-bg text-[#8a5a00]",
  success: "bg-brand-50 text-success",
  neutral: "bg-subtle text-muted",
};

function CoopCardView({ card }: { card: CoopCard }) {
  const b = badge(card);
  const task = yourTask(card);
  const action = primaryAction(card);
  const where = [card.zone, card.place].filter(Boolean).join(" · ");
  return (
    <Card
      className={cn(
        "flex h-full flex-col gap-4 rounded-[26px] p-6",
        card.state === "yours" && "ring-2 ring-gold",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-[19px]">{card.name}</h2>
          {where ? (
            <p className="mt-0.5 text-[12.5px] text-muted">{where}</p>
          ) : null}
        </div>
        <span
          className={cn(
            "shrink-0 rounded-full px-3 py-1 text-[12px] font-bold",
            BADGE[b.tone],
          )}
        >
          {b.label}
        </span>
      </div>

      <div
        className={cn(
          "rounded-xl px-4 py-3",
          task ? "bg-warning-bg" : "bg-surface",
        )}
      >
        {card.campaign ? (
          <p className="text-[12.5px] text-muted">{card.campaign.name}</p>
        ) : null}
        <p className="text-[14px] font-semibold">{stageLine(card)}</p>
        {task ? (
          <p className="mt-0.5 text-[12.5px] text-muted">{task}</p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2.5">
        {gauges(card).map((g) => (
          <div key={g.label}>
            <div className="flex items-baseline justify-between text-[13.5px]">
              <span className="text-muted">{g.label}</span>
              <span className="font-semibold">{g.value}</span>
            </div>
            {g.pct !== null ? (
              <div className="mt-1 h-2 rounded-full bg-subtle">
                <div
                  className="h-2 rounded-full bg-leaf"
                  style={{ width: `${g.pct}%` }}
                />
              </div>
            ) : null}
          </div>
        ))}
      </div>

      <dl className="grid grid-cols-3 gap-2">
        {counters(card).map((n) => (
          <div
            key={n.label}
            className={cn(
              "rounded-xl px-3 py-2",
              n.alert ? "bg-warning-bg text-[#8a5a00]" : "bg-surface",
            )}
          >
            <dd className="text-[18px] font-bold">{n.value}</dd>
            <dt
              className={cn(
                "text-[12px] leading-tight",
                n.alert ? "" : "text-muted",
              )}
            >
              {n.label}
            </dt>
          </div>
        ))}
      </dl>

      <form action="/api/session/workspace" method="post" className="mt-auto">
        <input type="hidden" name="workspace" value={`org:${card.id}`} />
        <input type="hidden" name="next" value={action.next} />
        <button
          type="submit"
          className={cn(
            "inline-flex h-11 w-full items-center justify-center gap-2 rounded-full text-[14px] font-bold",
            action.gold
              ? "bg-gold text-deep hover:brightness-95"
              : "bg-deep text-white hover:bg-forest",
          )}
        >
          {action.label} <ArrowRight className="size-4" aria-hidden />
        </button>
      </form>
    </Card>
  );
}
