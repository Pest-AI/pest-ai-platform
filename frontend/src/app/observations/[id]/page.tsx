import { ArrowLeft, CalendarDays, ClipboardList, MapPin, Sprout, UserRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { SEVERITY_STYLE, labelOf } from "@/components/observation-card";
import { Card } from "@/components/ui/card";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";
import { cn } from "@/lib/utils";

import { PURPOSE_LABELS, Thumb } from "../../parcelles/field-visits";
import { DiagnosticCard } from "./diagnostic-card";

export const metadata: Metadata = { title: "Observation" };

export default async function ObservationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const ctx = await loadOrgContext();
  const [obsResult, refsResult] = await Promise.all([
    ctx.api.GET("/api/v1/observations/{id}/", { params: { header: ctx.header, path: { id } } }),
    ctx.api.GET("/api/v1/visits/referentials/", { params: { header: ctx.header } }),
  ]);
  const o = obsResult.data;
  if (!o) notFound();
  const refs = refsResult.data;
  const sev = o.severity ? SEVERITY_STYLE[o.severity] : null;
  const symptoms = Array.isArray(o.symptoms) ? (o.symptoms as string[]) : [];
  const photos = o.attachments.filter((a) => a.content_type.startsWith("image/"));
  const date = new Date(o.observed_at).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" });

  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/observations"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "Observations terrain", o.parcel.agroid ?? "Observation"]}
    >
      <Link href="/observations" className="inline-flex items-center gap-1.5 text-[13px] font-bold text-forest hover:underline">
        <ArrowLeft className="size-4" aria-hidden />
        Observations terrain
      </Link>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="text-[28px] leading-9 sm:text-[32px] sm:leading-10">{labelOf(refs?.observation_types, o.observation_type)}</h1>
        {sev ? <span className={cn("rounded-full px-3 py-1 text-[13px] font-bold", sev.className)}>Gravité {sev.label.toLowerCase()}</span> : null}
      </div>
      <p className="mt-1 text-[14px] font-semibold text-muted">{date}</p>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="text-[16px]">Photos</h2>
            {photos.length ? (
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {photos.map((a) => (
                  <li key={a.id}>
                    <a href={`/fichiers/${a.file_id}`} target="_blank" rel="noopener" className="block overflow-hidden rounded-xl bg-deep focus-visible:outline-2 focus-visible:outline-gold">
                      {/* eslint-disable-next-line @next/next/no-img-element -- photo privée, servie par le Web OS */}
                      <img src={`/fichiers/${a.file_id}`} alt={PURPOSE_LABELS[a.purpose] ?? "Photo"} className="aspect-square w-full object-cover transition-transform hover:scale-[1.03]" />
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[14px] text-muted">Aucune photo pour cette observation.</p>
            )}
            {o.attachments.length > photos.length ? (
              <div className="mt-3 flex gap-2">
                {o.attachments
                  .filter((a) => !a.content_type.startsWith("image/"))
                  .map((a) => (
                    <Thumb key={a.id} item={a} size="size-16" />
                  ))}
              </div>
            ) : null}
          </Card>

          <Card className="p-5">
            <h2 className="text-[16px]">Ce qui a été relevé</h2>
            {symptoms.length ? (
              <ul className="mt-3 flex flex-wrap gap-2">
                {symptoms.map((s) => (
                  <li key={s} className="rounded-lg bg-brand-50 px-2.5 py-1 text-[13.5px] font-semibold text-forest">
                    {labelOf(refs?.symptoms, s)}
                  </li>
                ))}
              </ul>
            ) : null}
            {o.description ? <p className="mt-3 text-[14.5px] leading-6">« {o.description} »</p> : null}
            {!symptoms.length && !o.description ? <p className="mt-2 text-[14px] text-muted">Pas de détail saisi.</p> : null}
          </Card>
        </div>

        <aside className="space-y-5">
          <DiagnosticCard ctx={ctx} observation={o.id} hasPhotos={photos.length > 0} hasCrop={Boolean(o.crop_name)} />
          <Card className="p-5">
            <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 text-[14px]">
              <dt className="inline-flex items-center gap-2 font-semibold text-muted">
                <MapPin className="size-4" aria-hidden /> Parcelle
              </dt>
              <dd>
                <Link href={`/parcelles/${o.parcel.id}`} className="font-bold text-forest hover:underline">
                  <span className="tabular font-mono">{o.parcel.agroid ?? "AgroID en attente"}</span>
                </Link>
                {o.parcel.name ? <span className="block text-[13px] text-muted">{o.parcel.name}</span> : null}
              </dd>
              <dt className="inline-flex items-center gap-2 font-semibold text-muted">
                <Sprout className="size-4" aria-hidden /> Culture
              </dt>
              <dd className="font-semibold">
                {o.crop_name || "—"}
                {o.observed_stage ? <span className="block text-[13px] font-medium text-muted">{labelOf(refs?.stages, o.observed_stage)}</span> : null}
              </dd>
              {o.affected_share ? (
                <>
                  <dt className="font-semibold text-muted">Part touchée</dt>
                  <dd className="font-semibold">{labelOf(refs?.affected_share, o.affected_share)}</dd>
                </>
              ) : null}
              {o.cultivation_unit ? (
                <>
                  <dt className="font-semibold text-muted">Unité</dt>
                  <dd className="font-semibold">{o.cultivation_unit.label}</dd>
                </>
              ) : null}
              <dt className="inline-flex items-center gap-2 font-semibold text-muted">
                <UserRound className="size-4" aria-hidden /> Relevé par
              </dt>
              <dd className="font-semibold">{o.observed_by_name || "—"}</dd>
              <dt className="inline-flex items-center gap-2 font-semibold text-muted">
                <CalendarDays className="size-4" aria-hidden /> Le
              </dt>
              <dd className="font-semibold">{date}</dd>
            </dl>
          </Card>
          <Card className="p-5">
            <h2 className="text-[16px]">Contexte</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link
                href={`/parcelles/${o.parcel.id}`}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-forest px-4 text-[14px] font-bold text-white hover:bg-brand-700"
              >
                <ClipboardList className="size-4" aria-hidden />
                Voir la parcelle et ses visites
              </Link>
              <Link
                href={`/observations?parcelle=${o.parcel.id}`}
                className="inline-flex h-10 items-center rounded-xl border border-line-strong px-4 text-[14px] font-bold hover:bg-surface"
              >
                Toutes ses observations
              </Link>
            </div>
          </Card>
        </aside>
      </div>
    </AppShell>
  );
}
