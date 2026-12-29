import { BookOpen, CalendarRange, ExternalLink, Gauge, MapPin, Pencil, Sprout, Wheat } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type * as React from "react";

import { PageHeader } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { canEdit, getKnowledgeAccess } from "@/lib/knowledge";
import { VARIETY_STATUS, cycleLabel } from "@/lib/varieties";

import { KnowledgeShell } from "../../shell";
import { VarietyDecision } from "../variety-decision";

export const metadata: Metadata = { title: "Fiche variété" };

const UUID = /^[0-9a-f-]{36}$/;

const SEASONS: Record<string, string> = {
  rainy: "Hivernage",
  cold_dry: "Contre-saison froide",
  hot_dry: "Contre-saison chaude",
};
const TYPES: Record<string, string> = {
  pure_line: "Lignée pure",
  hybrid: "Hybride F1",
  open_pollinated: "Population (pollinisation libre)",
  local: "Variété locale",
  other: "Autre",
};

const num = (v: string | null) => (v == null ? null : Number(v).toLocaleString("fr-FR", { maximumFractionDigits: 1 }));

function Figure({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string | null }) {
  return (
    <div className="rounded-2xl border border-line bg-canvas p-4">
      <p className="flex items-center gap-2 text-[12.5px] font-semibold text-muted">
        <Icon className="size-4 text-brand-600" aria-hidden />
        {label}
      </p>
      <p className={`mt-1.5 text-[17px] leading-6 font-bold ${value ? "text-ink" : "text-muted"}`}>{value ?? "À renseigner"}</p>
    </div>
  );
}

function Section({ title, text, empty = "À renseigner" }: { title: string; text: string; empty?: string }) {
  return (
    <div className="border-t border-line py-4 first:border-t-0 first:pt-0">
      <h3 className="text-[14px] font-bold">{title}</h3>
      <p className={`mt-1 text-[14.5px] leading-[23px] whitespace-pre-line ${text ? "text-ink" : "text-muted italic"}`}>{text || empty}</p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="flex justify-between gap-4 border-b border-line py-2.5 text-[13.5px] last:border-b-0">
      <span className="text-muted">{label}</span>
      <span className="text-right font-semibold">{value || "—"}</span>
    </div>
  );
}

/**
 * Lot 48 : fiche d'une variété, comme la fiche AgroID d'une parcelle. Identité, chiffres clés,
 * comportement au champ, conduite et marché, source et validation, emploi dans les cycles.
 */
export default async function VarietySheetPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ enregistree?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  if (!UUID.test(id)) notFound();
  const [access, api] = await Promise.all([getKnowledgeAccess(), getApi()]);
  const { data: v } = await api.GET("/api/v1/knowledge/varieties/{id}/", { params: { path: { id } } });
  if (!v) notFound();
  const st = VARIETY_STATUS[v.status];
  const cycle = cycleLabel(v.cycle_days_min, v.cycle_days_max);
  const yieldText =
    v.yield_min_t_ha && v.yield_max_t_ha
      ? `${num(v.yield_min_t_ha)} à ${num(v.yield_max_t_ha)} t/ha`
      : v.yield_max_t_ha
        ? `jusqu'à ${num(v.yield_max_t_ha)} t/ha`
        : v.yield_min_t_ha
          ? `${num(v.yield_min_t_ha)} t/ha`
          : null;
  const editable = canEdit(access, "varieties", v.crop.code) && v.status !== "retired";
  const back = `/connaissances/varietes?culture=${v.crop.code}`;

  return (
    <KnowledgeShell breadcrumbs={["Variétés", v.crop.name_fr, v.name]} activeHref="/connaissances/varietes">
      <PageHeader
        context={`Variétés · ${v.crop.name_fr}`}
        title={v.name}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="secondary">
              <Link href={back}>Toutes les variétés</Link>
            </Button>
            {editable ? (
              <Button asChild>
                <Link href={`/connaissances/varietes/${v.id}/modifier`}>
                  <Pencil aria-hidden />
                  Compléter la fiche
                </Link>
              </Button>
            ) : null}
          </div>
        }
      />
      {sp.enregistree ? (
        <Alert tone="info" className="mt-4">
          Fiche enregistrée.{v.status === "proposed" ? " Elle attend la validation d'un agronome principal." : ""}
        </Alert>
      ) : null}

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          {/* Identité */}
          <Card className="rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill tone={st.tone}>{st.label}</StatusPill>
              {v.variety_type ? (
                <span className="rounded-full bg-subtle px-2.5 py-0.5 text-[12px] font-semibold text-ink">{TYPES[v.variety_type] ?? v.variety_type}</span>
              ) : null}
              {v.proposed_by_pest_ai ? (
                <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[12px] font-semibold text-forest">Proposée par PEST AI</span>
              ) : null}
            </div>
            <div className="mt-4 flex items-start gap-4">
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-50 text-forest" aria-hidden>
                <Sprout className="size-7" />
              </span>
              <div className="min-w-0">
                <p className="font-display text-[22px] leading-7 font-bold">{v.name}</p>
                <p className="mt-0.5 text-[14px] text-muted">
                  {v.crop.name_fr}
                  {v.code ? ` · ${v.code}` : ""}
                  {v.breeder ? ` · ${v.breeder}` : ""}
                  {v.release_year ? ` · ${v.release_year}` : ""}
                </p>
                {v.traits ? <p className="mt-3 text-[15px] leading-[24px]">{v.traits}</p> : null}
              </div>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Figure icon={CalendarRange} label="Cycle" value={cycle} />
              <Figure icon={Wheat} label="Rendement" value={yieldText} />
              <Figure icon={Gauge} label="Dose de semis" value={v.seed_rate_kg_ha ? `${num(v.seed_rate_kg_ha)} kg/ha` : null} />
              <Figure icon={MapPin} label="Zones" value={v.zones || null} />
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-[13px]">
              <span className="font-semibold text-muted">Saisons conseillées :</span>
              {v.seasons.length ? (
                v.seasons.map((s) => (
                  <span key={s} className="rounded-full bg-brand-50 px-2.5 py-1 font-semibold text-forest">
                    {SEASONS[s] ?? s}
                  </span>
                ))
              ) : (
                <span className="text-muted italic">à renseigner</span>
              )}
            </div>
          </Card>

          {/* Au champ */}
          <Card className="rounded-2xl p-5 sm:p-6">
            <h2 className="font-display text-[17px] font-bold">Au champ</h2>
            <div className="mt-4">
              <Section title="Description" text={v.description} />
              <Section title="Tolérances" text={v.tolerances} />
              <Section title="Résistances et sensibilités" text={v.resistances} />
            </div>
          </Card>

          {/* Conduite et marché */}
          <Card className="rounded-2xl p-5 sm:p-6">
            <h2 className="font-display text-[17px] font-bold">Conduite et marché</h2>
            <div className="mt-4">
              <Section title="Conseils de conduite" text={v.cultivation} />
              <Section title="Qualité, usage et marché" text={v.market} />
              <Section title="Où trouver les semences" text={v.seed_supply} />
            </div>
          </Card>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          {/* Complétude et décision */}
          <Card className="rounded-2xl p-5">
            <div className="flex items-baseline justify-between">
              <p className="text-[14px] font-semibold">Fiche remplie</p>
              <p className="text-[20px] font-bold text-forest">{v.completeness} %</p>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-subtle" aria-hidden>
              <div className="h-full rounded-full bg-brand-600" style={{ width: `${v.completeness}%` }} />
            </div>
            <p className="mt-2 text-[12.5px] text-muted">
              {v.status === "validated"
                ? "Validée : proposée dans les cycles de cette culture. La modifier la repasse « à confirmer »."
                : v.status === "proposed"
                  ? "À confirmer : elle sera proposée dans les cycles après validation par un agronome principal."
                  : "Retirée : elle n'est plus proposée ; les cycles qui l'utilisent la gardent."}
            </p>
            {access.can_validate ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {v.status === "proposed" ? (
                  <VarietyDecision id={v.id} decision="validate" label="Valider" confirm={`Valider ${v.name} ? Elle sera proposée dans les cycles de cette culture.`} />
                ) : null}
                {v.status !== "retired" ? (
                  <VarietyDecision id={v.id} decision="retire" label="Retirer" confirm={`Retirer ${v.name} ? Elle ne sera plus proposée ; les cycles qui l'utilisent la gardent.`} />
                ) : (
                  <VarietyDecision id={v.id} decision="restore" label="Remettre à confirmer" />
                )}
              </div>
            ) : null}
          </Card>

          {/* Identité détaillée */}
          <Card className="rounded-2xl p-5">
            <p className="text-[14px] font-semibold">Identité</p>
            <div className="mt-2">
              <Row label="Culture" value={v.crop.name_fr} />
              <Row label="Code ou synonyme" value={v.code} />
              <Row label="Type" value={TYPES[v.variety_type]} />
              <Row label="Obtenteur" value={v.breeder} />
              <Row label="Origine" value={v.origin} />
              <Row label="Homologation" value={v.release_year ? String(v.release_year) : null} />
              <Row label="Cycles qui l'utilisent" value={String(v.cycles_count)} />
            </div>
          </Card>

          {/* Source et validation */}
          <Card className="rounded-2xl p-5">
            <p className="flex items-center gap-2 text-[14px] font-semibold">
              <BookOpen className="size-4 text-brand-600" aria-hidden />
              Source et validation
            </p>
            <p className="mt-2 text-[13.5px] leading-[21px]">{v.source || "Source non renseignée."}</p>
            {v.source_url ? (
              <a href={v.source_url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-[13px] font-semibold text-forest underline">
                Consulter la source <ExternalLink className="size-3.5" aria-hidden />
              </a>
            ) : null}
            <p className="mt-3 border-t border-line pt-3 text-[12.5px] text-muted">
              {v.status === "validated" && v.validated_by_name
                ? `Validée par ${v.validated_by_name}${v.validated_at ? ` le ${new Date(v.validated_at).toLocaleDateString("fr-FR")}` : ""}.`
                : "Pas encore validée."}{" "}
              Mise à jour le {new Date(v.updated_at).toLocaleDateString("fr-FR")}.
            </p>
          </Card>
        </aside>
      </div>
    </KnowledgeShell>
  );
}
