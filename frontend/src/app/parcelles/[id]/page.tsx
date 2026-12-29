import { ArrowRight, CalendarClock, CalendarDays, MapPin, CheckCircle2, Circle, ClipboardList, Droplets, Fingerprint, FlaskConical, History, Images, Printer, Ruler, ShieldCheck, Sprout, TriangleAlert, UserRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { QrCode } from "@/components/qr-code";
import { SoilAssessmentCard } from "@/components/soil-assessment-card";
import { VegetationCard } from "@/components/vegetation-card";
import { WeatherCard } from "@/components/weather-card";
import { AppShell, PageHeader } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { ParcelShape } from "@/components/parcel-shape";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { currentWorkspace, getApi } from "@/lib/api/client";
import { getCampaignScope } from "@/lib/campaign";
import { type FollowInfo, FOLLOW_STATES, followByParcel } from "@/lib/field-map";
import { agroidUrl } from "@/lib/qr";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import {
  CAPTURE_METHODS,
  EVIDENCE_LABELS,
  OPERATOR_ROLE_LABELS,
  SITE_FIELD_LABELS,
  SITE_SOIL_FIELDS,
  SITE_WATER_FIELDS,
  arrangementLine,
  TENURE_LABELS,
  VALIDATION_STATUS,
  VERIFICATION_LABELS,
  formatArea,
  parcelStatus,
} from "@/lib/parcels";
import { ORGANIZATION_TYPE_LABELS, formatDate, organizationInitials, primaryRoleLabel } from "@/lib/spaces";

import { CommuneForm } from "../commune-form";
import { ReviewForm } from "../review-form";
import { RenameDialog } from "../rename-dialog";
import { SiteDialog } from "../site-dialog";
import { SoilTestDialog } from "../soil-test-dialog";
import { MediaGrid, VisitList } from "../field-visits";
import { type CycleRow } from "@/components/cycle-table";
import { CYCLE_STATUS } from "@/lib/agriculture";

export const metadata: Metadata = { title: "Fiche parcelle" };

const SOIL_METHOD_LABELS: Record<string, string> = { field_kit: "Kit de terrain", laboratory: "Laboratoire", sensor: "Capteur" };

type Geometry = { type: string; coordinates: unknown };

function Section({ title, icon: Icon, children }: { title: string; icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <Card className="rounded-2xl p-5">
      <h2 className="flex items-center gap-2 text-[16px] font-semibold">
        <Icon className="size-4 text-leaf" aria-hidden />
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </Card>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl bg-surface px-4 py-4 text-center text-[13px] text-muted">{children}</p>;
}

/** Saison en cours de la parcelle (lot 23C, maquette « Fiche AgroID ») : culture, avancement, étape. */
function SeasonCard({ info, cycleId, campaign }: { info: FollowInfo; cycleId: string | null; campaign: string }) {
  const state = FOLLOW_STATES[info.state];
  const progress = info.total ? Math.round((info.done / info.total) * 100) : 0;
  return (
    <section aria-label="Saison en cours" className="mt-4 rounded-[26px] bg-canvas p-5 shadow-card sm:p-6">
      <div className="flex flex-wrap items-center gap-5">
        <div
          className="grid size-20 shrink-0 place-items-center rounded-full"
          style={{ background: `conic-gradient(${state.color} ${progress * 3.6}deg, #e8efe8 0deg)` }}
        >
          <span className="tabular grid size-[62px] place-items-center rounded-full bg-canvas font-mono text-[16px] font-semibold text-forest">
            {info.total ? `${progress}%` : "–"}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-muted">Saison en cours{campaign ? `, ${campaign}` : ""}</p>
          <h2 className="text-[22px] leading-7">{info.crop || "Culture"}</h2>
          <p className="mt-0.5 inline-flex items-center gap-1.5 text-[13.5px] text-muted">
            <span className="size-2.5 rounded-full" style={{ backgroundColor: state.color }} aria-hidden />
            {info.stage ? `${info.stage} · ` : ""}
            {state.label}
            {info.total ? ` · ${info.done}/${info.total} étapes` : ""}
          </p>
        </div>
        {info.next ? (
          <div className={info.next.state === "late" ? "rounded-[20px] bg-warning-bg px-4 py-3" : "rounded-[20px] bg-surface px-4 py-3"}>
            <p className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold">
              <CalendarClock className="size-4" aria-hidden />
              {info.next.state === "late" ? "Étape en retard" : "Prochaine étape"}
            </p>
            <p className="text-[13px] text-muted">
              {info.next.title}
              {info.next.due ? `, ${formatDate(info.next.due)}` : ""}
            </p>
          </div>
        ) : null}
        {cycleId ? (
          <Link
            href={`/cycles/${cycleId}`}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-forest px-4 text-[13.5px] font-bold text-white hover:bg-brand-700"
          >
            Voir le cycle
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        ) : null}
      </div>
      {info.delays.length ? (
        <ul className="mt-3 flex flex-wrap gap-2">
          {info.delays.map((d) => (
            <li key={d} className="inline-flex items-center gap-1.5 rounded-full bg-warning-bg px-3 py-1 text-[12.5px] font-semibold text-warning">
              <TriangleAlert className="size-3.5" aria-hidden />
              {d}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

export default async function ParcelPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const justCreated = query.nouvelle === "1";
  const unitAdded = query.unite === "1";
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const workspace = await currentWorkspace();
  if (!workspace) redirect("/espaces");
  const api = await getApi();
  const header = { "X-Workspace": workspace };
  const [{ data: me }, orgResult, parcelResult, historyResult, contextResult, cyclesResult, refsResult, soilResult, visitsResult, filesResult, visitRefsResult, communesResult, weatherResult, assessmentResult, vegetationResult] = await Promise.all([
    api.GET("/api/v1/me/"),
    api.GET("/api/v1/organization/", { params: { header } }),
    api.GET("/api/v1/parcels/{id}/", { params: { header, path: { id } } }),
    api.GET("/api/v1/parcels/{id}/history/", { params: { header, path: { id } } }),
    api.GET("/api/v1/workspace/", { headers: header }),
    api.GET("/api/v1/crop-cycles/", { params: { header, query: { parcel: id } } }),
    api.GET("/api/v1/parcels/site-referentials/", { params: { header } }),
    api.GET("/api/v1/parcels/{id}/soil-tests/", { params: { header, path: { id } } }),
    api.GET("/api/v1/visits/", { params: { header, query: { parcel: id } } }),
    api.GET("/api/v1/files/", { params: { header, query: { parcel: id } } }),
    api.GET("/api/v1/visits/referentials/", { params: { header } }),
    api.GET("/api/v1/communes/"),
    api.GET("/api/v1/parcels/{id}/weather/", { params: { header, path: { id } } }),
    api.GET("/api/v1/parcels/{id}/soil-assessment/", { params: { header, path: { id } } }),
    api.GET("/api/v1/parcels/{id}/vegetation/", { params: { header, path: { id } } }),
  ]);
  if (!me) redirect("/connexion?erreur=session");
  if (!orgResult.data) redirect("/espaces?erreur=acces");
  if (!parcelResult.data) notFound();
  const org = orgResult.data;
  const p = parcelResult.data;
  const history = historyResult.data;
  const roles = me.memberships.find((m) => m.workspace === workspace)?.roles ?? [];
  const typeLabel = ORGANIZATION_TYPE_LABELS[org.organization_type] ?? org.organization_type;
  const permissions = contextResult.data?.permissions ?? [];
  const canReview = permissions.includes("parcels.validate_geometry");
  // null : cycles non accessibles avec ce rôle (section masquée).
  const cycles = cyclesResult.data ? (cyclesResult.data.results as CycleRow[]) : null;
  const canStartCycle = permissions.includes("crop_cycles.manage") && p.status !== "retired";
  const st = parcelStatus(p.status);
  const current = p.current_geometry;
  const validation = current ? VALIDATION_STATUS[current.validation.status] : null;
  const previous = (history?.geometries ?? []).filter((g) => !g.is_current).slice(0, 3).map((g) => g.geometry as Geometry);
  const needsReview = current && ["flagged", "pending"].includes(current.validation.status);
  const siteRefs = refsResult.data?.fields ?? {};
  const soilTests = soilResult.data ?? [];
  const soilParams = (refsResult.data?.soil_parameters ?? []).filter((sp) => soilTests.some((t) => t.values.some((v) => v.parameter === sp.code)));
  // null : visites ou fichiers non accessibles avec ce rôle (section masquée).
  const visits = visitsResult.data ?? null;
  const files = filesResult.data ?? null;
  const visitRefs = visitRefsResult.data ?? null;
  const site = p.site_profile;
  const operator = p.operators.find((o) => o.is_current && o.operator_role === "primary");
  // Lot 23C : saison en cours de la parcelle (campagne de la barre latérale).
  const scope = await getCampaignScope();
  const followRows = cycles
    ? ((
        await api.GET("/api/v1/itineraries/follow-up/", { params: { header, query: { campaign: scope?.selected?.id } } })
      ).data?.rows ?? []).filter((r) => r.parcel.id === p.id)
    : [];
  const season = followByParcel(followRows, {})[p.id] ?? null;
  const seasonCycle = followRows[0]?.cycle ?? null;
  const campaignName = scope?.selected?.name ?? "";
  const siteValue = (f: string) => {
    const raw = site ? (site as unknown as Record<string, string>)[f] : "";
    return raw ? (siteRefs[f]?.find((i) => i.value === raw)?.label ?? raw) : "";
  };
  const siteRows = [...SITE_WATER_FIELDS, ...SITE_SOIL_FIELDS, "road_access"].filter((f) => siteValue(f));
  const canEditSite = p.access === "manage" && p.status !== "retired";
  const canAddUnit = canEditSite && permissions.includes("parcels.create");

  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/parcelles"
      workspace={{ name: org.short_name || org.name, roleLabel: typeLabel, initials: organizationInitials(org.name) }}
      user={{ firstName: me.first_name, lastName: me.last_name, roleLabel: primaryRoleLabel(roles) }}
      breadcrumbs={[org.short_name || org.name, "Parcelles & AgroID", p.agroid ?? "Brouillon"]}
      search={{ action: "/parcelles", placeholder: "Rechercher un AgroID ou une parcelle…" }}
    >
      <PageHeader
        back={operator ? { href: `/producteurs/${operator.producer}`, label: operator.producer_name } : { href: "/parcelles", label: "Parcelles" }}
        context={p.agroid ? `AgroID ${p.agroid}` : "AgroID en attente"}
        title={p.local_name || "Parcelle sans nom"}
        description={`${p.registration_channel === "producer_self" ? "Déclarée par le producteur" : "Enregistrée par l'organisation"} le ${formatDate(p.created_at)}${p.commune ? `, ${p.commune.name}` : ""}${p.access === "view" ? ", consultation seule" : ""}`}
        actions={
          p.agroid ? (
            <Link
              href={`/parcelles/${p.id}/fiche`}
              className="group flex shrink-0 items-center gap-3 rounded-[20px] bg-white p-2 pr-4 text-ink shadow-card transition-transform hover:-translate-y-px"
              title="Imprimer la fiche AgroID"
            >
              <QrCode value={agroidUrl(p.agroid)} size={64} label={`QR code de l'AgroID ${p.agroid}`} />
              <span className="max-w-[9rem] text-[13px] leading-5 font-bold">
                Fiche à poser au champ
                <span className="mt-0.5 flex items-center gap-1 text-[12.5px] font-bold text-forest group-hover:underline">
                  <Printer className="size-3.5" aria-hidden />
                  Imprimer
                </span>
              </span>
            </Link>
          ) : null
        }
      />

      {/* Lot 46 : ce que l'équipe de gestion peut faire sur la fiche, au même endroit. */}
      {canEditSite || canStartCycle ? (
        <section aria-label="Modifier la parcelle" className="mb-4 flex flex-wrap items-center gap-2">
          {canEditSite ? <RenameDialog parcelId={p.id} current={p.local_name ?? ""} /> : null}
          {canEditSite ? (
            <SiteDialog
              parcelId={p.id}
              refs={siteRefs}
              current={site ? (site as unknown as Record<string, string | null>) : null}
              label="Sol, eau et accès"
            />
          ) : null}
          {canStartCycle ? (
            <Link
              href={`/cycles/nouveau?parcelle=${p.id}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-forest px-4 text-[13px] font-semibold text-white transition-colors hover:bg-brand-700"
            >
              <Sprout className="size-4" aria-hidden />
              Enregistrer une culture
            </Link>
          ) : null}
        </section>
      ) : null}
      {p.access === "view" && p.status !== "retired" ? (
        <Alert tone="info" className="mb-4">
          Consultation seule : votre rôle ne permet pas de modifier cette parcelle, ou elle a été
          enregistrée par une autre organisation (seule celle-ci modifie son nom, son sol et ses
          cultures).
        </Alert>
      ) : null}

      {unitAdded ? (
        <Alert tone="info" className="mt-3">
          Unité de culture enregistrée.
        </Alert>
      ) : null}
      {justCreated ? (
        <Alert tone="info" className="mt-3">
          Parcelle enregistrée : son AgroID est attribué et définitif.
        </Alert>
      ) : null}

      {/* Carte d'identité AgroID (même objet que dans l'app terrain) */}
      <section aria-label="Identité de la parcelle" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["AgroID", <span key="a" className="tabular font-mono text-[15px]">{p.agroid ?? "En attente"}</span>, Fingerprint],
          ["Surface", <span key="s" className="tabular font-mono">{formatArea(p.current_area_m2)}</span>, Ruler],
          [
            "Statut",
            <span key="t" className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full" style={{ backgroundColor: st.color }} aria-hidden />
              {st.label}
            </span>,
            ShieldCheck,
          ],
          ["Fiche complète à", <span key="c" className="tabular font-mono">{p.completeness.percent} %</span>, ClipboardList],
        ].map(([label, value, Icon]) => {
          const I = Icon as React.ComponentType<{ className?: string }>;
          return (
            <div key={label as string} className="flex items-center gap-3 rounded-[20px] bg-canvas p-4 shadow-card">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-forest text-gold">
                <I className="size-[18px]" />
              </span>
              <span className="min-w-0">
                <span className="block text-[12.5px] text-muted">{label as string}</span>
                <span className="block truncate text-[15px] font-semibold">{value as React.ReactNode}</span>
              </span>
            </div>
          );
        })}
      </section>

      {season ? <SeasonCard info={season} cycleId={seasonCycle} campaign={campaignName} /> : null}

      {vegetationResult.data ? (
        <section aria-label="Végétation" className="mt-5">
          <VegetationCard data={vegetationResult.data} />
        </section>
      ) : null}

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-5">
        <div className="space-y-4">
          {current ? (
            <ParcelShape current={current.geometry as Geometry} previous={previous} color={st.color} />
          ) : (
            <Card className="grid h-[320px] place-items-center rounded-2xl text-center">
              <div className="px-6">
                <p className="text-[14px] font-semibold">Contour à relever sur le terrain</p>
                <p className="mt-1 text-[13px] text-muted">
                  {Array.isArray(p.centroid)
                    ? `Position enregistrée : ${(p.centroid as number[])[1]?.toFixed(5)}, ${(p.centroid as number[])[0]?.toFixed(5)}`
                    : "Aucune position enregistrée."}
                </p>
              </div>
            </Card>
          )}

          {current && validation ? (
            <Section title="Contrôle du contour" icon={needsReview ? TriangleAlert : ShieldCheck}>
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill tone={validation.tone}>{validation.label}</StatusPill>
                <span className="text-[13px] text-muted">
                  Version {current.version} · {CAPTURE_METHODS[current.capture_method] ?? current.capture_method}
                  {current.gps_accuracy_m ? ` · précision ${Number(current.gps_accuracy_m).toLocaleString("fr-FR")} m` : ""}
                </span>
              </div>
              {current.validation.labels.length ? (
                <ul className="mt-3 space-y-1.5 text-[14px]">
                  {current.validation.labels.map((label) => (
                    <li key={label} className="flex items-center gap-2">
                      <span className="size-1.5 rounded-full bg-gold" aria-hidden />
                      {label}
                    </li>
                  ))}
                  {current.validation.overlaps.map((o, i) => (
                    <li key={i} className="pl-3.5 text-[13px] text-muted">
                      Chevauchement de {Number(o.percent).toLocaleString("fr-FR")} % avec{" "}
                      {o.parcel_id ? (
                        <Link href={`/parcelles/${o.parcel_id}`} className="font-mono font-semibold text-brand-700 hover:underline">
                          {String(o.agroid)}
                        </Link>
                      ) : (
                        String(o.label)
                      )}
                    </li>
                  ))}
                </ul>
              ) : null}
              {current.validation.review ? (
                <p className="mt-3 rounded-xl bg-surface px-3 py-2 text-[13px] text-muted">
                  Décision : {current.validation.review.decision === "valid" ? "confirmé" : "refusé"}
                  {current.validation.review.note ? ` — « ${String(current.validation.review.note)} »` : ""}
                </p>
              ) : null}
              {needsReview && canReview ? <ReviewForm parcelId={p.id} geometryId={current.id} /> : null}
              {needsReview && !canReview ? (
                <p className="mt-3 text-[13px] text-muted">Un agronome ou un gérant doit confirmer ce contour.</p>
              ) : null}
            </Section>
          ) : null}

          <Section title="Historique du contour" icon={History}>
            {history?.geometries.length ? (
              <ol className="space-y-2">
                {history.geometries.map((g) => {
                  const v = VALIDATION_STATUS[g.validation.status];
                  return (
                    <li key={g.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-line px-3 py-2.5">
                      <span className="tabular font-mono text-[13px] font-semibold">v{g.version}</span>
                      <span className="tabular font-mono text-[13px]">{formatArea(g.area_m2)}</span>
                      <span className="text-[13px] text-muted">{CAPTURE_METHODS[g.capture_method] ?? g.capture_method}</span>
                      <span className="ml-auto flex items-center gap-2">
                        {v ? <StatusPill tone={v.tone}>{v.label}</StatusPill> : null}
                        <span className="tabular font-mono text-[12px] text-muted">{formatDate(g.captured_at)}</span>
                        {g.is_current ? <StatusPill tone="success">Courant</StatusPill> : null}
                      </span>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <Empty>Aucun contour enregistré.</Empty>
            )}
          </Section>
        </div>

        <div className="space-y-4">
          <Card className="rounded-2xl p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[16px] font-semibold">Complétude de la fiche</h2>
              <span className="tabular font-mono text-[22px] font-semibold text-gold-deep">{p.completeness.percent} %</span>
            </div>
            <div
              className="mt-3 h-2.5 overflow-hidden rounded-full bg-subtle"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={p.completeness.percent}
              aria-label="Complétude de la fiche"
            >
              <div className="h-full rounded-full bg-gold" style={{ width: `${p.completeness.percent}%` }} />
            </div>
            <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[13px]">
              {p.completeness.blocks.map((b) => (
                <li key={b.key} className={b.done ? "flex items-center gap-1.5" : "flex items-center gap-1.5 text-muted"}>
                  {b.done ? <CheckCircle2 className="size-3.5 text-success" aria-hidden /> : <Circle className="size-3.5" aria-hidden />}
                  {b.label}
                  <span className="sr-only">{b.done ? " : renseigné" : " : à compléter"}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-[16px] font-semibold">
                <Droplets className="size-4 text-leaf" aria-hidden />
                Sol et eau
              </h2>
              {canEditSite ? (
                <SiteDialog
                  parcelId={p.id}
                  refs={siteRefs}
                  current={site ? (site as unknown as Record<string, string | null>) : null}
                />
              ) : null}
            </div>
            <div className="mt-3">
              {siteRows.length ? (
                <>
                  <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13px]">
                    {siteRows.map((f) => (
                      <div key={f} className="contents">
                        <dt className="text-muted">{SITE_FIELD_LABELS[f] ?? f}</dt>
                        <dd className="font-medium">{siteValue(f)}</dd>
                      </div>
                    ))}
                    {site?.scheme_name ? (
                      <>
                        <dt className="text-muted">Périmètre</dt>
                        <dd className="font-medium">{site.scheme_name}</dd>
                      </>
                    ) : null}
                    {site?.distance_to_village_km ? (
                      <>
                        <dt className="text-muted">Distance au village</dt>
                        <dd className="tabular font-mono">{Number(site.distance_to_village_km).toLocaleString("fr-FR")} km</dd>
                      </>
                    ) : null}
                  </dl>
                  <p className="mt-3 text-[12px] text-muted">
                    {EVIDENCE_LABELS[site?.evidence ?? ""] ?? ""} · le {formatDate(site?.observed_on ?? "")}
                  </p>
                </>
              ) : (
                <Empty>Sol et eau pas encore renseignés.</Empty>
              )}
            </div>
          </Card>

          <Card className="rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-[16px] font-semibold">
                <FlaskConical className="size-4 text-leaf" aria-hidden />
                Mesures du sol
              </h2>
              <span className="flex items-center gap-2">
                {soilTests.length ? <span className="text-[12px] text-muted">{soilTests.length} mesure{soilTests.length > 1 ? "s" : ""}</span> : null}
                {canEditSite ? (
                  <SoilTestDialog
                    parcelId={p.id}
                    parameters={refsResult.data?.soil_parameters ?? []}
                    methods={refsResult.data?.soil_test_methods ?? []}
                  />
                ) : null}
              </span>
            </div>
            <div className="mt-3">
              {soilTests.length ? (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    {soilTests[0]!.values.map((v) => (
                      <div key={v.parameter} className={`rounded-xl px-3 py-2 ${v.unusual ? "bg-warning-bg" : "bg-surface"}`}>
                        <p className={`text-[11px] ${v.unusual ? "text-warning" : "text-muted"}`}>{v.label}</p>
                        <p className="tabular font-mono text-[15px]">
                          {v.value.replace(".", ",")}
                          {v.unit ? <span className="text-[11px] text-muted"> {v.unit}</span> : null}
                        </p>
                      </div>
                    ))}
                  </div>
                  <p className="mt-3 text-[12px] text-muted">
                    {SOIL_METHOD_LABELS[soilTests[0]!.method] ?? soilTests[0]!.method}
                    {soilTests[0]!.device_model ? ` (${soilTests[0]!.device_model})` : ""} · le {formatDate(soilTests[0]!.measured_at)}
                    {soilTests[0]!.depth_cm ? ` · sonde à ${soilTests[0]!.depth_cm} cm` : ""}
                    {soilTests[0]!.values.some((v) => v.unusual) ? " · en orange : valeur inhabituelle, à vérifier" : ""}
                  </p>
                  {soilTests.length > 1 ? (
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full text-[12px]">
                        <caption className="sr-only">Historique des mesures du sol</caption>
                        <thead>
                          <tr className="text-left text-muted">
                            <th className="py-1 pr-3 font-medium">Date</th>
                            {soilParams.map((sp) => (
                              <th key={sp.code} className="py-1 pr-3 font-medium">
                                {sp.code === "ph" ? "pH" : sp.label.replace(/ \(.*\)/, "")}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {soilTests.map((t) => (
                            <tr key={t.id} className="border-t border-line">
                              <td className="py-1.5 pr-3">{formatDate(t.measured_at)}</td>
                              {soilParams.map((sp) => {
                                const v = t.values.find((x) => x.parameter === sp.code);
                                return (
                                  <td key={sp.code} className={`tabular py-1.5 pr-3 font-mono ${v?.unusual ? "text-warning" : ""}`}>
                                    {v ? v.value.replace(".", ",") : "—"}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null}
                </>
              ) : (
                <Empty>Pas encore mesuré. Saisissez une mesure ici, ou l&apos;agent la fait au kit depuis l&apos;app terrain : le bilan de sol et ses recommandations suivent.</Empty>
              )}
            </div>
          </Card>

          {assessmentResult.data ? <SoilAssessmentCard data={assessmentResult.data} parcelId={id} canReview={permissions.includes("soil.review")} /> : null}

          {visits ? (
            <Card className="rounded-2xl p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-[16px] font-semibold">
                  <ClipboardList className="size-4 text-leaf" aria-hidden />
                  Visites terrain
                </h2>
                {visits.count ? <span className="text-[12px] text-muted">{visits.count} visite{visits.count > 1 ? "s" : ""}</span> : null}
              </div>
              <div className="mt-3">
                {visits.results.length ? (
                  <VisitList visits={visits.results.slice(0, 5)} refs={visitRefs} />
                ) : (
                  <Empty>Aucune visite. Les agents enregistrent leurs visites et observations depuis l&apos;app terrain.</Empty>
                )}
              </div>
            </Card>
          ) : null}

          {files ? (
            <Card className="rounded-2xl p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-[16px] font-semibold">
                  <Images className="size-4 text-leaf" aria-hidden />
                  Photos et documents
                </h2>
                {files.length ? <span className="text-[12px] text-muted">{files.length}</span> : null}
              </div>
              <div className="mt-3">{files.length ? <MediaGrid items={files} /> : <Empty>Aucune photo pour l&apos;instant.</Empty>}</div>
            </Card>
          ) : null}

          <Section title="Exploitants" icon={UserRound}>
            {p.operators.length ? (
              <ul className="space-y-2">
                {p.operators.map((o) => (
                  <li key={o.id} className="rounded-xl border border-line px-3 py-2.5">
                    <Link href={`/producteurs/${o.producer}`} className="text-[14px] font-semibold hover:underline">
                      {o.producer_name}
                    </Link>
                    <p className="text-[12px] text-muted">
                      {OPERATOR_ROLE_LABELS[o.operator_role] ?? o.operator_role} · depuis le {formatDate(o.start_date)} ·{" "}
                      {VERIFICATION_LABELS[o.verification_status] ?? o.verification_status}
                    </p>
                    {arrangementLine(o) ? <p className="text-[12px] text-muted">{arrangementLine(o)}</p> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Aucun exploitant renseigné.</Empty>
            )}
          </Section>

          <Section title="Propriété" icon={ShieldCheck}>
            {p.owners.length ? (
              <ul className="space-y-2">
                {p.owners.map((o) => (
                  <li key={o.id} className="rounded-xl border border-line px-3 py-2.5">
                    <p className="text-[14px] font-semibold">{o.owner_display}</p>
                    <p className="text-[12px] text-muted">
                      {TENURE_LABELS[o.tenure_type] ?? o.tenure_type}
                      {o.share_percent ? ` · ${Number(o.share_percent).toLocaleString("fr-FR")} %` : ""} · depuis le{" "}
                      {formatDate(o.start_date)} · {VERIFICATION_LABELS[o.verification_status] ?? o.verification_status}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Aucun propriétaire renseigné.</Empty>
            )}
            <p className="mt-3 text-[12px] text-muted">La propriété et l&apos;exploitation sont tenues séparément.</p>
          </Section>

          {cycles ? (
            <Section title="Cycles de culture" icon={Sprout}>
              {cycles.length ? (
                <ul className="divide-y divide-line">
                  {cycles.slice(0, 6).map((c) => {
                    const cst = CYCLE_STATUS[c.status] ?? { label: c.status, tone: "neutral" as const };
                    return (
                      <li key={c.id}>
                        <Link href={`/cycles/${c.id}`} className="flex items-center gap-3 py-2 hover:opacity-80">
                          <span className="min-w-0 flex-1 truncate text-[13px]">
                            <span className="font-semibold">{c.crop.name_fr}</span>
                            <span className="text-muted"> · {c.campaign?.name ?? "hors campagne"}</span>
                          </span>
                          <StatusPill tone={cst.tone}>{cst.label}</StatusPill>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <Empty>Aucun cycle de culture.</Empty>
              )}
              {canStartCycle ? (
                <Link href={`/cycles/nouveau?parcelle=${p.id}`} className="mt-3 inline-block text-[13px] font-semibold text-brand-700 hover:underline">
                  Démarrer un cycle sur cette parcelle
                </Link>
              ) : null}
            </Section>
          ) : null}

          <Section title="Unités de culture" icon={Ruler}>
            {p.units.length ? (
              <ul className="divide-y divide-line">
                {p.units.map((u) => (
                  <li key={u.id} className="py-2">
                    <div className="flex items-center gap-3">
                      <span className="tabular font-mono text-[13px] font-semibold">{u.code}</span>
                      <span className="min-w-0 flex-1 truncate text-[13px]">{u.name || "—"}</span>
                      <span className="tabular font-mono text-[12px] text-muted">{formatArea(u.area_m2)}</span>
                      {u.status === "retired" ? (
                        <StatusPill tone="neutral">Retirée</StatusPill>
                      ) : u.check.status === "flagged" ? (
                        <StatusPill tone="warning">Signalée</StatusPill>
                      ) : u.geometry ? (
                        <StatusPill tone="success">Contour</StatusPill>
                      ) : null}
                    </div>
                    {u.check.labels.length ? <p className="mt-0.5 text-[12px] text-warning">{u.check.labels.join(" · ")}</p> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Pas d&apos;unité de culture.</Empty>
            )}
            {canAddUnit ? (
              <Link href={`/parcelles/${p.id}/unite`} className="mt-3 inline-block text-[13px] font-semibold text-brand-700 hover:underline">
                Ajouter une unité de culture
              </Link>
            ) : null}
          </Section>

          {weatherResult.data ? <WeatherCard weather={weatherResult.data} /> : null}

          <Section title="Commune" icon={MapPin}>
            {p.commune ? (
              <p className="text-[14px]">
                <span className="font-semibold">{p.commune.name}</span>
                <span className="text-muted"> · département de {p.commune.department}{p.commune.sector ? ` · secteur ${p.commune.sector}` : ""}</span>
              </p>
            ) : (
              <Empty>Commune non renseignée : elle situe la parcelle pour les calendriers culturaux et les diagnostics.</Empty>
            )}
            {canEditSite ? <CommuneForm parcelId={p.id} current={p.commune?.code ?? ""} communes={(communesResult.data ?? []).map((c) => ({ code: c.code, name: c.name, department: c.department, sector_label: c.sector_label }))} /> : null}
          </Section>

          <Section title="Identité" icon={CalendarDays}>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[13px]">
              <dt className="text-muted">AgroID</dt>
              <dd className="font-mono font-semibold">{p.agroid ?? "En attente"}</dd>
              <dt className="text-muted">Attribué le</dt>
              <dd className="tabular font-mono">{p.agroid_assigned_at ? formatDate(p.agroid_assigned_at) : "—"}</dd>
              <dt className="text-muted">Pays</dt>
              <dd>{p.country_code}</dd>
              <dt className="text-muted">Point central</dt>
              <dd className="tabular font-mono">
                {p.centroid && p.centroid.length === 2
                  ? `${Number(p.centroid[1]).toFixed(5)}° N, ${Math.abs(Number(p.centroid[0])).toFixed(5)}° W`
                  : "—"}
              </dd>
            </dl>
          </Section>
        </div>
      </div>
    </AppShell>
  );
}
