import { MessageCircle, Mic, Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { AgroIdBadge } from "@/components/agroid-badge";
import { AppShell, PageHeader } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Card } from "@/components/ui/card";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";
import { formatPhone } from "@/lib/phone";

import { DecideForm } from "./decide-form";
import { HandleForm } from "./handle-form";

export const metadata: Metadata = { title: "Demandes d'aide" };

const when = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

/** Demandes d'aide envoyées par les producteurs depuis leur app (lot 7). */
export default async function HelpRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ etat?: string }>;
}) {
  const etat = (await searchParams).etat;
  const done = etat === "traitees";
  const confirming = etat === "a-confirmer";
  const ctx = await loadOrgContext();
  const { data } = await ctx.api.GET("/api/v1/help-requests/", {
    params: {
      header: ctx.header,
      query: { status: done ? "handled" : "open" },
    },
  });
  const rows = data ?? [];
  const canHandle = ctx.can("producers.create");
  // Lot 20E : récoltes et travaux déclarés par les producteurs, à confirmer.
  const { data: declared } = await ctx.api.GET(
    "/api/v1/producer-declarations/",
    {
      params: { header: ctx.header, query: { status: "pending" } },
    },
  );
  const toConfirm = declared ?? [];
  const canDecide = ctx.can("crop_cycles.manage");

  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/demandes-aide"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "Demandes d'aide"]}
    >
      <PageHeader
        context="Terrain"
        title="Demandes d'aide"
        description="Envoyées par les producteurs depuis leur app, avec leurs récoltes et travaux à confirmer. Les agents terrain et les gérants sont prévenus ; appelez le producteur, puis marquez la demande traitée avec une réponse qu'il lira."
      />
      <div className="mt-5 flex gap-2" role="tablist">
        {[
          ["En attente", "/demandes-aide", !done && !confirming],
          [
            toConfirm.length
              ? `À confirmer · ${toConfirm.length}`
              : "À confirmer",
            "/demandes-aide?etat=a-confirmer",
            confirming,
          ],
          ["Traitées", "/demandes-aide?etat=traitees", done],
        ].map(([label, href, active]) => (
          <Link
            key={String(href)}
            href={String(href)}
            role="tab"
            aria-selected={Boolean(active)}
            className={`rounded-full px-4 py-1.5 text-[14px] font-semibold ${active ? "bg-forest text-white" : "bg-surface text-muted hover:text-ink"}`}
          >
            {label}
          </Link>
        ))}
      </div>
      {confirming ? (
        toConfirm.length === 0 ? (
          <Card className="mt-5 px-6 py-12 text-center text-[14px] text-muted">
            Rien à confirmer.
          </Card>
        ) : (
          <div className="mt-5 space-y-3">
            {toConfirm.map((d) => (
              <Card key={d.id} className="rounded-2xl px-5 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold">
                      {d.kind === "harvest"
                        ? `Récolte : ${Math.round(Number(d.quantity_kg ?? 0))} kg${d.original_unit && d.original_unit !== "kg" && d.original_quantity ? ` (${Number(d.original_quantity)} × ${d.original_unit})` : ""}`
                        : `Fait : ${d.step_title}`}
                    </p>
                    <p className="text-[13px] text-muted">
                      {d.producer.name} · {d.crop} · {d.field} ·{" "}
                      <AgroIdBadge code={d.agroid} />
                    </p>
                    <p className="text-[13px] text-muted">
                      {d.kind === "harvest" ? "Récoltée le " : "Faite le "}
                      {new Date(
                        (d.kind === "harvest" ? d.harvest_date : d.done_on) ??
                          d.created_at,
                      ).toLocaleDateString("fr-FR", {
                        day: "numeric",
                        month: "long",
                      })}
                      {" · déclarée le "}
                      {when(d.created_at)}
                    </p>
                  </div>
                  <StatusPill tone="warning">À confirmer</StatusPill>
                </div>
                {canDecide ? (
                  <DecideForm
                    id={d.id}
                    harvestKg={
                      d.kind === "harvest" ? (d.quantity_kg ?? null) : undefined
                    }
                  />
                ) : null}
              </Card>
            ))}
          </div>
        )
      ) : rows.length === 0 ? (
        <Card className="mt-5 px-6 py-12 text-center text-[14px] text-muted">
          {done
            ? "Aucune demande traitée pour l'instant."
            : "Aucune demande en attente."}
        </Card>
      ) : (
        <div className="mt-5 space-y-3">
          {rows.map((r) => (
            <Card key={r.id} className="rounded-2xl px-5 py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold">
                    {r.producer.name}{" "}
                    <span className="font-normal text-muted">
                      · {r.topic_label}
                    </span>
                  </p>
                  <p className="text-[13px] text-muted">
                    {when(r.created_at)}
                    {r.parcel ? (
                      <>
                        {" · "}
                        <Link
                          href={`/parcelles/${r.parcel.id}`}
                          className="hover:underline"
                        >
                          <AgroIdBadge code={r.parcel.agroid} />
                        </Link>
                      </>
                    ) : null}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {r.status === "open" ? (
                    <StatusPill
                      tone={r.topic === "plant" ? "danger" : "warning"}
                    >
                      En attente
                    </StatusPill>
                  ) : (
                    <StatusPill tone="success">Traitée</StatusPill>
                  )}
                </div>
              </div>
              {r.message ? (
                <p className="mt-2 text-[14.5px]">« {r.message} »</p>
              ) : null}
              {r.has_audio ? (
                <div className="mt-3 rounded-xl bg-surface px-3 py-3">
                  <p className="flex items-center gap-1.5 text-[13px] font-semibold text-muted">
                    <Mic className="size-4" aria-hidden />
                    Message vocal
                    {r.audio_seconds ? ` · ${r.audio_seconds} s` : ""}
                  </p>
                  <audio
                    controls
                    preload="none"
                    src={`/demandes-aide/${r.id}/audio`}
                    className="mt-2 w-full max-w-md"
                  />
                  {r.voice_status === "pending" ? (
                    <p className="mt-2 text-[13px] text-muted">
                      Transcription en cours…
                    </p>
                  ) : null}
                  {r.summary ? (
                    <p className="mt-2 text-[14.5px]">
                      <span className="font-semibold">Résumé : </span>
                      {r.summary}
                    </p>
                  ) : null}
                  {r.transcript ? (
                    <details className="mt-1 text-[13px] text-muted">
                      <summary className="cursor-pointer">
                        Transcription automatique (à vérifier à l&apos;écoute)
                      </summary>
                      <p className="mt-1">{r.transcript}</p>
                    </details>
                  ) : null}
                  {r.voice_status === "failed" && r.voice_error ? (
                    <p className="mt-2 text-[13px] text-muted">
                      {r.voice_error}
                    </p>
                  ) : null}
                </div>
              ) : null}
              {r.producer.phone ? (
                <div className="mt-3 flex flex-wrap gap-3 text-[13.5px] font-semibold">
                  <a
                    href={`tel:${r.producer.phone}`}
                    className="inline-flex items-center gap-1.5 text-forest hover:underline"
                  >
                    <Phone className="size-4" aria-hidden />
                    {formatPhone(r.producer.phone)}
                  </a>
                  <a
                    href={`https://wa.me/${r.producer.phone.replace(/\D/g, "")}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-forest hover:underline"
                  >
                    <MessageCircle className="size-4" aria-hidden />
                    WhatsApp
                  </a>
                </div>
              ) : null}
              {r.status === "handled" ? (
                <p className="mt-3 border-t border-line pt-3 text-[13.5px] text-muted">
                  Traitée par {r.handled_by || "—"}
                  {r.handled_at ? ` le ${when(r.handled_at)}` : ""}
                  {r.reply ? ` : « ${r.reply} »` : ""}
                </p>
              ) : canHandle ? (
                <HandleForm id={r.id} />
              ) : null}
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
