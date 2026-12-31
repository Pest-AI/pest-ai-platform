import { PLANTING_METHODS, SEED_SOURCES } from "@/lib/agriculture";
import { CalendarRange, KeyRound, Route, Scale, Sprout, TriangleAlert, Wheat } from "lucide-react";
import type { Metadata } from "next";
import type * as React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AgroIdBadge } from "@/components/agroid-badge";
import { AppShell, PageHeader } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import {
  CYCLE_STATUS,
  MEASUREMENT_METHODS,
  OPERATION_TYPES,
  SOURCES,
  formatKg,
  shortDate,
  yieldTHa,
} from "@/lib/agriculture";
import type { components } from "@/lib/api/schema";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";
import { STEP_STATE, type StepState, gapLabel, lateLabel, progress } from "@/lib/itineraries";
import { gapLabel as yieldGapLabel, formatTonnes, rangeLabel } from "@/lib/yields";
import { formatArea } from "@/lib/parcels";

import {
  AddHarvestButton,
  AddOperationButton,
  ConfirmCropButton,
  CycleStatusActions,
  EditDatesButton,
} from "./cycle-dialogs";
import { CycleSoilCard } from "@/components/cycle-soil-card";

import { CheckStepButton, ChooseItinerary, UndoStepButton } from "./itinerary-card";

type Opened = { context: string; title: string; description?: string; node: React.ReactNode };

export const metadata: Metadata = { title: "Cycle de culture" };

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd className="mt-0.5 text-[14px] font-semibold">{children}</dd>
    </div>
  );
}

export default async function CyclePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  // Lot 39 : un formulaire s'ouvre en page entière (?formulaire=…).
  const formulaire = (await searchParams).formulaire ?? "";
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const justCreated = (await searchParams).nouveau === "1";
  const ctx = await loadOrgContext();
  const [cycleResult, cropsResult, planResult, calendarResult, yieldResult, soilResult] = await Promise.all([
    ctx.api.GET("/api/v1/crop-cycles/{id}/", { params: { header: ctx.header, path: { id } } }),
    ctx.api.GET("/api/v1/crops/"),
    ctx.api.GET("/api/v1/crop-cycles/{id}/itinerary/", { params: { header: ctx.header, path: { id } } }),
    ctx.api.GET("/api/v1/crop-cycles/{id}/calendar/", { params: { header: ctx.header, path: { id } } }),
    ctx.api.GET("/api/v1/crop-cycles/{id}/yield/", { params: { header: ctx.header, path: { id } } }),
    ctx.api.GET("/api/v1/crop-cycles/{id}/soil-preparation/", { params: { header: ctx.header, path: { id } } }),
  ]);
  const c = cycleResult.data;
  if (!c) notFound();
  const st = CYCLE_STATUS[c.status] ?? { label: c.status, tone: "neutral" as const };
  const editable = ctx.can("crop_cycles.manage") && !c.is_archived;
  const canHarvest = editable && (c.status === "in_progress" || c.status === "harvested");
  const harvestArea = c.harvests.reduce((s, h) => s + Number(h.harvested_area_m2 ?? 0), 0);
  const yieldText = yieldTHa(c.total_harvest_kg, harvestArea || c.declared_area_m2);
  const operations = [...c.operations].sort((a, b) =>
    (b.performed_date ?? b.planned_date ?? "").localeCompare(a.performed_date ?? a.planned_date ?? ""),
  );

  const cropChoices = (cropsResult.data ?? []).map((k) => ({ code: k.code, name_fr: k.name_fr }));
  const datesValues = {
    sowing_date: c.sowing_date,
    transplanting_date: c.transplanting_date,
    expected_harvest_date: c.expected_harvest_date,
    harvest_end_date: c.harvest_end_date,
    declared_area_m2: c.declared_area_m2,
    seed_source: c.seed_source,
    planting_method: c.planting_method,
    previous: c.previous_fallow ? "fallow" : (c.previous_crop?.code ?? ""),
  };
  const here = `/cycles/${c.id}?formulaire=`;
  const back = { back: `/cycles/${c.id}` };
  const forms: Record<string, Opened> = {};
  if (editable) {
    forms.dates = {
      context: "Cycle",
      title: "Dates, surface et implantation",
      node: <EditDatesButton cycleId={c.id} values={datesValues} crops={cropChoices} page={back} />,
    };
    forms.operation = {
      context: "Cycle",
      title: "Nouvelle opération",
      description: "Semis, irrigation, fertilisation, traitement…",
      node: <AddOperationButton cycleId={c.id} page={back} />,
    };
  }
  if (canHarvest)
    forms.recolte = {
      context: "Cycle",
      title: "Nouvelle récolte",
      node: <AddHarvestButton cycleId={c.id} minDate={c.sowing_date} page={back} />,
    };
  if (ctx.can("crop_cycles.confirm") && !c.is_archived)
    forms.culture = {
      context: "Cycle",
      title: "Confirmer la culture",
      description: "Culture vérifiée sur la parcelle. La culture déclarée reste dans l'historique.",
      node: <ConfirmCropButton cycleId={c.id} current={c.crop.code} crops={cropChoices} page={back} />,
    };
  const opened: Opened | null = forms[formulaire] ?? null;

  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/campagnes"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "Campagnes", "Cycle"]}
    >
      {opened ? (
        <>
          <PageHeader context={opened.context} title={opened.title} description={opened.description} />
          {opened.node}
        </>
      ) : (
        <>
          <PageHeader
            back={{
              href: c.campaign ? `/campagnes/${c.campaign.id}` : "/cycles",
              label: c.campaign ? c.campaign.name : "Cycles de culture",
            }}
            context={c.campaign ? "Cycle de culture" : "Cycle de culture · hors campagne"}
            title={`${c.crop.name_fr}${c.variety ? ` · ${c.variety.name}` : ""}`}
            description={`${c.parcel.local_name || "Parcelle sans nom"}${c.cultivation_unit ? ` · unité ${c.cultivation_unit.code}` : ""}`}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill tone={st.tone}>{st.label}</StatusPill>
                {c.is_archived ? <StatusPill tone="neutral">Archivé</StatusPill> : null}
                {editable ? <CycleStatusActions cycleId={c.id} status={c.status} /> : null}
              </div>
            }
          />
          {justCreated ? (
            <Alert tone="info" className="mt-3">
              Cycle enregistré. Ajoutez les opérations au fil de la saison, puis les récoltes.
            </Alert>
          ) : null}

          {c.overlaps.length > 0 ? (
            <Alert tone="warning" className="mt-4">
              <span>
                <span>
                  Autre{c.overlaps.length > 1 ? "s" : ""} cycle{c.overlaps.length > 1 ? "s" : ""} en même temps sur
                  cette parcelle :{" "}
                  {c.overlaps.map((o, i) => (
                    <span key={o.id}>
                      {i > 0 ? ", " : ""}
                      <Link href={`/cycles/${o.id}`} className="font-semibold underline">
                        {o.crop}
                      </Link>
                    </span>
                  ))}
                  . Normal pour des cultures associées ; sinon, vérifiez qu&apos;il ne s&apos;agit pas d&apos;un
                  doublon.
                </span>
              </span>
            </Alert>
          ) : null}

          <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
            <Card className="h-fit rounded-2xl p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[15px] font-semibold">Le cycle</h2>
                {editable ? (
                  <EditDatesButton cycleId={c.id} values={datesValues} crops={cropChoices} href={`${here}dates`} />
                ) : null}
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3.5">
                <Fact label="Parcelle">
                  <Link href={`/parcelles/${c.parcel.id}`} className="hover:underline">
                    {c.parcel.agroid ? <AgroIdBadge code={c.parcel.agroid} /> : c.parcel.local_name}
                  </Link>
                </Fact>
                <Fact label="Exploitant">{c.operator?.name ?? "—"}</Fact>
                <Fact label="Culture déclarée">{c.declared_crop.name_fr}</Fact>
                <Fact label="Culture confirmée">
                  {c.confirmed_crop ? (
                    <span className="text-forest">
                      {c.confirmed_crop.name_fr}{" "}
                      <span className="font-normal text-muted">le {shortDate(c.confirmed_at)}</span>
                    </span>
                  ) : (
                    <span className="font-normal text-muted">pas encore</span>
                  )}
                </Fact>
                <Fact label={c.sowing_date ? "Semis" : "Semis prévu"}>
                  {shortDate(c.sowing_date ?? c.planned_sowing_date)}
                </Fact>
                <Fact label="Repiquage">{shortDate(c.transplanting_date)}</Fact>
                <Fact label="Récolte prévue">{shortDate(c.expected_harvest_date)}</Fact>
                <Fact label="Fin de récolte">{shortDate(c.harvest_end_date)}</Fact>
                <Fact label="Surface cultivée">{c.declared_area_m2 ? formatArea(c.declared_area_m2) : "—"}</Fact>
                <Fact label="Rendement">{yieldText ?? "—"}</Fact>
                <Fact label="Semence">{SEED_SOURCES[c.seed_source] ?? "—"}</Fact>
                <Fact label="Implantation">{PLANTING_METHODS[c.planting_method] ?? "—"}</Fact>
                <Fact label="Saison précédente">
                  {c.previous_fallow ? "Jachère" : (c.previous_crop?.name_fr ?? "—")}
                </Fact>
              </dl>
              {ctx.can("crop_cycles.confirm") && !c.is_archived ? (
                <div className="mt-4 border-t border-line pt-4">
                  <ConfirmCropButton cycleId={c.id} current={c.crop.code} crops={cropChoices} href={`${here}culture`} />
                </div>
              ) : null}
            </Card>

            <div className="space-y-5">
              {soilResult.data ? <CycleSoilCard data={soilResult.data} parcelId={c.parcel.id} /> : null}
              {calendarResult.data ? <CalendarSection crop={c.crop.name_fr} data={calendarResult.data} /> : null}
              {yieldResult.data ? <YieldSection crop={c.crop.name_fr} data={yieldResult.data} /> : null}
              {planResult.data ? (
                <ItinerarySection
                  cycleId={c.id}
                  crop={c.crop.name_fr}
                  plan={planResult.data}
                  archived={c.is_archived}
                />
              ) : null}
              <section>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-[16px] font-semibold">
                    <Wheat className="size-4 text-leaf" aria-hidden />
                    Récoltes
                    {c.total_harvest_kg ? (
                      <span className="tabular font-mono text-[14px] font-normal text-muted">
                        · {formatKg(c.total_harvest_kg)}
                      </span>
                    ) : null}
                  </h2>
                  {canHarvest ? (
                    <AddHarvestButton cycleId={c.id} minDate={c.sowing_date} href={`${here}recolte`} />
                  ) : null}
                </div>
                {c.harvests.length === 0 ? (
                  <Card className="rounded-2xl px-5 py-6 text-center text-[14px] text-muted">
                    {c.status === "planned"
                      ? "Démarrez le cycle pour enregistrer des récoltes."
                      : "Aucune récolte enregistrée."}
                  </Card>
                ) : (
                  <Card className="overflow-hidden rounded-2xl">
                    <ul aria-label="Récoltes">
                      {c.harvests.map((h) => (
                        <li
                          key={h.id}
                          className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3 last:border-0"
                        >
                          <span className="text-[14px]">
                            <span className="tabular font-mono font-semibold">{formatKg(h.quantity_kg)}</span>
                            {h.original_quantity && h.original_unit ? (
                              <span className="text-muted">
                                {" "}
                                · {Number(h.original_quantity).toLocaleString("fr-FR")} × {h.original_unit}
                              </span>
                            ) : null}
                          </span>
                          <span className="text-[13px] text-muted">
                            {shortDate(h.harvest_date)} ·{" "}
                            {MEASUREMENT_METHODS[h.measurement_method] ?? h.measurement_method}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </Card>
                )}
              </section>

              <section>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-[16px] font-semibold">
                    <Sprout className="size-4 text-leaf" aria-hidden />
                    Opérations
                  </h2>
                  {editable ? <AddOperationButton cycleId={c.id} href={`${here}operation`} /> : null}
                </div>
                {operations.length === 0 ? (
                  <Card className="rounded-2xl px-5 py-6 text-center text-[14px] text-muted">
                    Aucune opération : préparation du sol, semis, irrigation, fertilisation, traitements…
                  </Card>
                ) : (
                  <Card className="overflow-hidden rounded-2xl">
                    <ol aria-label="Opérations">
                      {operations.map((o) => (
                        <li
                          key={o.id}
                          className="grid grid-cols-[110px_minmax(0,1fr)] gap-x-4 border-b border-line px-5 py-3 last:border-0"
                        >
                          <span className="tabular text-[13px] text-muted">
                            {shortDate(o.performed_date ?? o.planned_date)}
                            {!o.performed_date ? (
                              <span className="block text-[11px] font-semibold text-gold">prévue</span>
                            ) : null}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-[14px] font-semibold">
                              {OPERATION_TYPES[o.operation_type] ?? o.operation_type}
                            </span>
                            <span className="block text-[13px] text-muted">
                              {[
                                o.product_text,
                                o.quantity
                                  ? `${Number(o.quantity).toLocaleString("fr-FR")} ${o.quantity_unit}`.trim()
                                  : "",
                                SOURCES[o.source] ?? o.source,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                            {o.notes ? <span className="mt-0.5 block text-[13px]">{o.notes}</span> : null}
                          </span>
                        </li>
                      ))}
                    </ol>
                  </Card>
                )}
              </section>
            </div>
          </div>
        </>
      )}
    </AppShell>
  );
}

type Plan = components["schemas"]["CyclePlan"];
type CycleCalendar = components["schemas"]["CycleCalendar"];
type CycleYield = components["schemas"]["CycleYield"];

const DELAY_COLOR: Record<string, string> = { danger: "text-danger", warning: "text-[#8a5a00]", info: "text-muted" };

/** Calendrier cultural : stade attendu, fenêtre de semis, période de récolte et retards (lot 4). */
function CalendarSection({ crop, data }: { crop: string; data: CycleCalendar }) {
  return (
    <section aria-label="Calendrier cultural">
      <h2 className="mb-3 flex items-center gap-2 text-[16px] font-semibold">
        <CalendarRange className="size-4 text-leaf" aria-hidden />
        Calendrier cultural
      </h2>
      <Card className="rounded-2xl px-5 py-4">
        {!data.calendar ? (
          <p className="text-[14px] text-muted">
            Pas encore de calendrier validé pour « {crop} »
            {data.commune ? ` dans le secteur de ${data.commune.sector_label || data.commune.name}` : ""}.
            {!data.commune ? " Renseignez la commune de la parcelle pour un calendrier plus précis." : ""}
          </p>
        ) : (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[14px]">
            <dt className="text-muted">Stade attendu</dt>
            <dd className="font-semibold">
              {data.stage || "—"}
              {data.stage_estimated && data.stage ? (
                <span className="font-normal text-muted"> (d&apos;après le semis prévu)</span>
              ) : null}
            </dd>
            <dt className="text-muted">Fenêtre de semis</dt>
            <dd>
              {data.window_start && data.window_end
                ? `${shortDate(data.window_start)} → ${shortDate(data.window_end)}`
                : "—"}
            </dd>
            <dt className="text-muted">Récolte prévue</dt>
            <dd>
              {data.harvest_from && data.harvest_to
                ? `${shortDate(data.harvest_from)} → ${shortDate(data.harvest_to)}`
                : "après le semis"}
            </dd>
            <dt className="text-muted">Lieu</dt>
            <dd>
              {data.commune
                ? `${data.commune.name} (${data.commune.department})`
                : (data.zone ?? "Commune non renseignée")}
            </dd>
            <dt className="text-muted">Calendrier</dt>
            <dd className="text-[13px] text-muted">
              {data.calendar.label}
              {data.calendar.status === "draft" ? " · brouillon (staging)" : ""}
              {data.calendar.source ? ` · ${data.calendar.source}` : ""}
            </dd>
          </dl>
        )}
        {data.delays.length ? (
          <ul className="mt-3 space-y-1 border-t border-line pt-3" aria-label="Retards">
            {data.delays.map((d) => (
              <li
                key={`${d.code}-${d.label}`}
                className={`flex items-start gap-2 text-[13.5px] font-semibold ${DELAY_COLOR[d.severity] ?? ""}`}
              >
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                {d.label}
              </li>
            ))}
          </ul>
        ) : null}
      </Card>
    </section>
  );
}

/** Production attendue : référence × surface, pertes du référentiel, corrigée par les récoltes (lot 6). */
function YieldSection({ crop, data }: { crop: string; data: CycleYield }) {
  const ref = data.reference;
  const final = data.state === "final";
  return (
    <section aria-label="Production attendue">
      <h2 className="mb-3 flex items-center gap-2 text-[16px] font-semibold">
        <Scale className="size-4 text-leaf" aria-hidden />
        Production attendue
      </h2>
      <Card className="rounded-2xl px-5 py-4">
        {data.state === "abandoned" ? (
          <p className="text-[14px] text-muted">Cycle abandonné : pas d&apos;estimation.</p>
        ) : (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <p className="tabular font-mono text-[26px] leading-none font-semibold">
                {data.expected_kg !== null ? formatTonnes(data.expected_kg) : "—"}
              </p>
              <p className="text-[13px] text-muted">
                {final
                  ? "récoltés"
                  : data.state === "harvesting"
                    ? `dont ${formatTonnes(data.harvested_kg)} déjà récoltés`
                    : data.low_kg !== null
                      ? `fourchette ${rangeLabel(data.low_kg, data.high_kg)}`
                      : ""}
              </p>
            </div>
            {final && data.gap_pct !== null ? (
              <p className="mt-1 text-[13.5px] font-semibold">
                {data.actual_t_ha !== null ? `${String(data.actual_t_ha).replace(".", ",")} t/ha · ` : ""}
                {yieldGapLabel(data.gap_pct)} ({formatTonnes(data.estimate_kg)})
              </p>
            ) : null}
            {data.state === "no_reference" ? (
              <p className="mt-2 text-[14px] text-muted">
                Pas encore de rendement de référence validé pour « {crop} » (variété, zone, saison et régime
                d&apos;eau), ni de rendement sur la fiche de la variété.
                {data.harvested_kg
                  ? " La production affichée est celle déjà récoltée."
                  : " Rien n'est estimé tant qu'il manque."}
              </p>
            ) : null}
            {data.state === "no_area" ? (
              <p className="mt-2 text-[14px] text-muted">
                Surface inconnue : renseignez la surface cultivée du cycle ou mesurez l&apos;unité de culture.
              </p>
            ) : null}
            {data.basis ? (
              <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 border-t border-line pt-3 text-[14px]">
                <dt className="text-muted">Base du calcul</dt>
                <dd>
                  {String(data.basis_low_t_ha).replace(".", ",")} à {String(data.basis_high_t_ha).replace(".", ",")} t/ha,
                  habituel {String(data.basis_typical_t_ha).replace(".", ",")}
                  <span className="block text-[13px] text-muted">
                    {data.basis_label}
                    {ref
                      ? ` · ${ref.scope}${ref.status === "draft" ? " · brouillon (staging)" : ""} · ${ref.source}`
                      : " · performances annoncées par le semencier"}
                  </span>
                </dd>
                <dt className="text-muted">Surface</dt>
                <dd>
                  {data.area_m2 ? formatArea(data.area_m2) : "—"}
                  {data.area_source_label ? (
                    <span className="text-muted"> · {data.area_source_label.toLowerCase()}</span>
                  ) : null}
                </dd>
                {data.water_regime_label ? (
                  <>
                    <dt className="text-muted">Eau</dt>
                    <dd>{data.water_regime_label}</dd>
                  </>
                ) : null}
              </dl>
            ) : null}
            {data.adjustments.length ? (
              <ul className="mt-3 space-y-1 border-t border-line pt-3" aria-label="Pertes appliquées">
                {data.adjustments.map((a) => (
                  <li key={a.code} className="flex items-start gap-2 text-[13.5px] font-semibold text-[#8a5a00]">
                    <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                    {a.label} : {a.loss_pct ? `−${a.loss_pct} %` : "pas de taux dans le référentiel, non appliqué"}
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        )}
      </Card>
    </section>
  );
}

/** Itinéraire technique du cycle : étapes datées, état, cochées depuis le terrain ou ici. */
function ItinerarySection({
  cycleId,
  crop,
  plan,
  archived,
}: {
  cycleId: string;
  crop: string;
  plan: Plan;
  archived: boolean;
}) {
  const pct = progress(plan.counts);
  const canCheck = plan.can_check && !archived;
  return (
    <section aria-label="Itinéraire technique">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[16px] font-semibold">
          <Route className="size-4 text-leaf" aria-hidden />
          Itinéraire technique
        </h2>
        {canCheck && !plan.fixed && plan.itinerary && plan.alternatives.length > 1 ? (
          <ChooseItinerary
            cycleId={cycleId}
            current={plan.itinerary.id}
            choices={plan.alternatives.map((a) => ({
              id: a.id,
              label: `${a.name} v${a.version} · ${a.zone?.name ?? "toutes zones"} · ${a.season_label}`,
            }))}
          />
        ) : null}
      </div>
      {!plan.itinerary ? (
        <Card className="rounded-2xl px-5 py-6 text-center text-[14px] text-muted">
          Pas encore d&apos;itinéraire validé pour la culture « {crop} » dans cette zone et cette saison. L&apos;équipe
          agronomique PEST AI les prépare dans la base de connaissances. Vérifiez aussi que la commune de la parcelle
          est renseignée : c&apos;est elle qui fixe la zone, donc l&apos;itinéraire proposé.
        </Card>
      ) : (
        <Card className="overflow-hidden rounded-2xl">
          <div className="border-b border-line px-5 py-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-[14.5px] font-semibold">
                {plan.itinerary.name}{" "}
                <span className="font-mono text-[12.5px] font-normal text-muted">v{plan.itinerary.version}</span>
                {plan.itinerary.status === "draft" ? (
                  <span className="ml-2 text-[12px] font-semibold text-[#8a5a00]">brouillon (staging)</span>
                ) : null}
              </span>
              <span className="text-[13px] text-muted">
                {plan.counts.done + plan.counts.skipped}/{plan.counts.total} étapes
                {plan.counts.late ? (
                  <span className="font-semibold text-danger">
                    {" "}
                    · {plan.counts.late} en retard
                    {plan.counts.key_late
                      ? ` dont ${plan.counts.key_late} clé${plan.counts.key_late > 1 ? "s" : ""}`
                      : ""}
                  </span>
                ) : null}
              </span>
            </div>
            <div
              className="mt-2 h-2 overflow-hidden rounded-full bg-subtle"
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Avancement de l'itinéraire"
            >
              <div className="h-full rounded-full bg-leaf" style={{ width: `${pct}%` }} />
            </div>
            {!plan.references.sowing ? (
              <p className="mt-2 text-[13px] text-[#8a5a00]">
                Indiquez la date de semis (ou de semis prévu) pour dater les étapes.
              </p>
            ) : plan.references.sowing_estimated ? (
              <p className="mt-2 text-[13px] text-muted">
                Dates estimées depuis le semis prévu : elles se recalent dès la date de semis réelle.
              </p>
            ) : null}
          </div>
          <ol aria-label="Étapes de l'itinéraire">
            {plan.steps.map((s) => {
              const state = STEP_STATE[s.state as StepState] ?? STEP_STATE.undated;
              const manual = s.check && s.check.source !== "cycle";
              return (
                <li
                  key={s.id}
                  className="grid grid-cols-[96px_minmax(0,1fr)_auto] items-start gap-x-4 border-b border-line px-5 py-3 last:border-0"
                >
                  <span className="tabular text-[13px] text-muted">
                    {s.due ? shortDate(s.due) : "—"}
                    {s.due && s.estimated ? <span className="block text-[11px]">estimée</span> : null}
                  </span>
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2 text-[14px] font-semibold">
                      {s.title}
                      {s.is_key ? <KeyRound className="size-3.5 text-[#8a5a00]" aria-label="Étape clé" /> : null}
                      <StatusPill tone={state.tone}>{state.label}</StatusPill>
                    </span>
                    <span className="block text-[13px] text-muted">
                      {[
                        s.kind_label.toLowerCase() === s.title.toLowerCase() ? "" : s.kind_label,
                        s.inputs,
                        s.state === "late" ? lateLabel(s.gap_days) : "",
                        s.check?.status === "done" && s.check.done_on
                          ? `fait le ${shortDate(s.check.done_on)}, ${gapLabel(s.gap_days)}`
                          : "",
                        s.check?.source === "cycle" ? "date du cycle" : "",
                        manual && s.check?.by_name ? `par ${s.check.by_name}` : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                    {s.check?.note && manual ? (
                      <span className="mt-0.5 block text-[13px]">« {s.check.note} »</span>
                    ) : null}
                  </span>
                  <span className="pt-0.5">
                    {canCheck && !s.check ? <CheckStepButton cycleId={cycleId} stepId={s.id} title={s.title} /> : null}
                    {canCheck && manual ? <UndoStepButton cycleId={cycleId} stepId={s.id} title={s.title} /> : null}
                  </span>
                </li>
              );
            })}
          </ol>
        </Card>
      )}
    </section>
  );
}
