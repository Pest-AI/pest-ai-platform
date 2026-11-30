import { Camera, ChevronLeft, ChevronRight, Download, Eye, FlaskConical, MapPin, Sprout, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { AppShell, PageHeader, Stat, StatRow } from "@/components/app-shell";
import { AutoSubmitSelect } from "@/components/auto-submit-select";
import { ListToolbar } from "@/components/list-toolbar";
import { ObservationCard, type ObservationRow, SEVERITY_STYLE, labelOf, observationRef, type VisitRefs } from "@/components/observation-card";
import { SideDrawer } from "@/components/side-drawer";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { getCampaignScope } from "@/lib/campaign";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";
import { formatDate } from "@/lib/spaces";
import { cn } from "@/lib/utils";

import { PURPOSE_LABELS } from "../parcelles/field-visits";

export const metadata: Metadata = { title: "Observations terrain" };

const UUID = /^[0-9a-f-]{36}$/;
const PAGE_SIZE = 50;
const SEVERITIES: [string, string][] = [
  ["", "Gravité : toutes"],
  ["high", "Forte"],
  ["high,medium", "Moyenne ou forte"],
  ["low", "Faible"],
];
const PERIODS: [string, string][] = [
  ["", "Toutes périodes"],
  ["7", "7 j"],
  ["30", "30 j"],
  ["90", "90 j"],
];
const TABS = ["observations", "diagnostics", "alertes"] as const;
type Tab = (typeof TABS)[number];

const isoDaysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

/**
 * Observations terrain (maquette AI Studio) : période, indicateurs, onglets
 * Observations / Diagnostics / Alertes, tableau et tiroir de détail.
 * Tout suit la campagne choisie dans la barre du haut.
 */
export default async function ObservationsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").slice(0, 80);
  const tab: Tab = TABS.includes(sp.onglet as Tab) ? (sp.onglet as Tab) : "observations";
  const severityParam = SEVERITIES.some(([v]) => v === sp.gravite) ? (sp.gravite as string) : "";
  const severity = tab === "alertes" ? "high" : severityParam;
  const period = PERIODS.some(([v]) => v === sp.periode) ? (sp.periode as string) : "";
  const type = /^[a-z_]{2,32}$/.test(sp.type ?? "") ? (sp.type as string) : "";
  const crop = UUID.test(sp.culture ?? "") ? (sp.culture as string) : "";
  const parcel = UUID.test(sp.parcelle ?? "") ? (sp.parcelle as string) : "";
  const photos = sp.photos === "1";
  const display = sp.affichage === "cartes" ? "cartes" : "tableau";
  const open = UUID.test(sp.voir ?? "") ? (sp.voir as string) : "";
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);

  const ctx = await loadOrgContext();
  const campaign = (await getCampaignScope())?.selected ?? null;
  const scope = { campaign: campaign?.id, since: period ? isoDaysAgo(Number(period)) : undefined };
  const filters = {
    ...scope,
    q: q || undefined,
    severity: severity || undefined,
    type: type || undefined,
    crop: crop || undefined,
    parcel: parcel || undefined,
    photos: photos ? true : undefined,
  };
  const header = ctx.header;
  const [listResult, summaryResult, scopeResult, refsResult, cropsResult, openResult] = await Promise.all([
    tab === "diagnostics" ? null : ctx.api.GET("/api/v1/observations/", { params: { header, query: { ...filters, page } } }),
    ctx.api.GET("/api/v1/observations/summary/", { params: { header, query: filters } }),
    // Campagne + période seules : chiffres des onglets et total de référence.
    ctx.api.GET("/api/v1/observations/summary/", { params: { header, query: scope } }),
    ctx.api.GET("/api/v1/visits/referentials/", { params: { header } }),
    ctx.api.GET("/api/v1/crops/"),
    open ? ctx.api.GET("/api/v1/observations/{id}/", { params: { header, path: { id: open } } }) : null,
  ]);
  const data = listResult?.data ?? null;
  const summary = summaryResult.data;
  const scopeSummary = scopeResult.data;
  const refs = refsResult.data ?? null;
  const detail = openResult?.data ?? null;
  const filtered = Boolean(q || severityParam || type || crop || parcel || photos);

  const href = (over: Record<string, string | number | undefined> = {}) => {
    const u = new URLSearchParams();
    const base: Record<string, string | number | undefined> = {
      onglet: tab === "observations" ? undefined : tab,
      periode: period || undefined,
      q: q || undefined,
      gravite: tab === "alertes" ? undefined : severityParam || undefined,
      type: type || undefined,
      culture: crop || undefined,
      parcelle: parcel || undefined,
      photos: photos ? "1" : undefined,
      affichage: display === "cartes" ? "cartes" : undefined,
      page: page > 1 ? page : undefined,
    };
    for (const [k, v] of Object.entries({ ...base, ...over })) if (v !== undefined && v !== "") u.set(k, String(v));
    return `/observations${u.size ? `?${u}` : ""}`;
  };
  const rows = (data?.results ?? []) as ObservationRow[];
  const first = data && data.count ? (page - 1) * PAGE_SIZE + 1 : 0;
  const last = data ? Math.min(page * PAGE_SIZE, data.count) : 0;
  // Export : mêmes filtres que la liste affichée, campagne comprise.
  const exportParams = new URLSearchParams(href({ page: undefined, affichage: undefined, onglet: undefined }).split("?")[1] ?? "");
  if (tab === "alertes") exportParams.set("gravite", "high");
  if (campaign) exportParams.set("campagne", campaign.id);
  const exportHref = `/observations/export${exportParams.size ? `?${exportParams}` : ""}`;
  const scopeLabel = [campaign ? campaign.name : "Toutes les campagnes", period ? `${period} derniers jours` : null].filter(Boolean).join(", ");

  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/observations"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "Observations terrain"]}
    >
      <PageHeader
        context={`${ctx.org.name} · ${scopeLabel}`}
        title="Observations terrain"
        description="Ravageurs, maladies, état des cultures et dégâts relevés au champ par les agents, avec leurs photos."
        actions={
          summary ? (
            <a
              href={exportHref}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-canvas px-4 text-[14px] font-bold text-ink shadow-card hover:shadow-pop focus-visible:outline-2 focus-visible:outline-gold"
            >
              <Download className="size-4 text-forest" aria-hidden />
              Exporter
            </a>
          ) : null
        }
      />

      {!summary || !scopeSummary ? (
        <Alert tone="info" className="mt-6">
          Les observations ne sont pas accessibles avec votre rôle.
        </Alert>
      ) : (
        <>
          <nav aria-label="Période" className="mt-5 inline-flex rounded-xl bg-canvas p-1 shadow-card">
            {PERIODS.map(([value, label]) => (
              <Link
                key={value || "all"}
                href={href({ periode: value || undefined, page: undefined })}
                aria-current={period === value ? "true" : undefined}
                className={cn(
                  "rounded-lg px-3.5 py-1.5 text-[13px] font-bold transition-colors",
                  period === value ? "bg-deep text-white" : "text-muted hover:text-ink",
                )}
              >
                {label}
              </Link>
            ))}
          </nav>

          <StatRow>
            <Stat label="Observations" icon={Eye} value={String(scopeSummary.total)} hint={`dont ${scopeSummary.last_7_days} ces 7 derniers jours`} />
            <Stat
              label="Gravité forte"
              icon={TriangleAlert}
              iconTone="gold"
              value={String(scopeSummary.high)}
              valueTone={scopeSummary.high ? "warning" : undefined}
              hint={`${scopeSummary.medium} de gravité moyenne`}
              href={tab === "alertes" ? undefined : href({ onglet: "alertes", page: undefined })}
            />
            <Stat
              label="Avec photos"
              icon={Camera}
              value={String(scopeSummary.with_photos)}
              hint="exploitables pour un diagnostic"
              href={photos ? undefined : href({ photos: "1", page: undefined })}
            />
            <Stat label="Parcelles concernées" icon={MapPin} value={String(scopeSummary.parcels)} hint={scopeLabel} />
          </StatRow>

          <section aria-label="Liste" className="mt-6">
            <div role="tablist" aria-label="Vues" className="flex gap-1 overflow-x-auto border-b border-line">
              {(
                [
                  ["observations", "Observations", scopeSummary.total],
                  ["diagnostics", "Diagnostics", 0],
                  ["alertes", "Alertes", scopeSummary.high],
                ] as const
              ).map(([key, label, n]) => (
                <Link
                  key={key}
                  role="tab"
                  aria-selected={tab === key}
                  href={href({ onglet: key === "observations" ? undefined : key, page: undefined, gravite: undefined })}
                  className={cn(
                    "-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-[14px] font-bold whitespace-nowrap transition-colors",
                    tab === key ? "border-gold text-ink" : "border-transparent text-muted hover:text-ink",
                  )}
                >
                  {label}
                  <span
                    className={cn(
                      "tabular rounded-md px-1.5 py-0.5 font-mono text-[12px]",
                      tab === key ? "bg-deep text-gold" : "bg-subtle text-muted",
                      key === "alertes" && n > 0 && tab !== key && "bg-danger-bg text-danger",
                    )}
                  >
                    {n}
                  </span>
                </Link>
              ))}
            </div>

            {tab === "diagnostics" ? (
              <Card className="mt-5 grid place-items-center px-6 py-14 text-center">
                <span className="grid size-12 place-items-center rounded-2xl bg-deep text-gold">
                  <FlaskConical className="size-6" aria-hidden />
                </span>
                <p className="mt-3 text-[17px] font-bold">Aucun diagnostic pour le moment</p>
                <p className="mt-1 max-w-md text-[14px] text-muted">
                  Les diagnostics validés ou corrigés par un agronome apparaîtront ici, rattachés à leur observation et à la campagne.
                </p>
                <Link href={href({ onglet: undefined, photos: "1", page: undefined })} className="mt-4 text-[14px] font-bold text-forest hover:underline">
                  Voir les {scopeSummary.with_photos} observations avec photos
                </Link>
              </Card>
            ) : data ? (
              <>
                <ListToolbar
                  action="/observations"
                  q={q}
                  placeholder="AgroID, nom de parcelle ou description…"
                  count={data.count}
                  total={tab === "alertes" ? scopeSummary.high : scopeSummary.total}
                  noun={tab === "alertes" ? "alertes" : "observations"}
                  view={display}
                  viewHref={(v) => href({ affichage: v === "cartes" ? "cartes" : undefined })}
                  hidden={Object.fromEntries(
                    Object.entries({
                      onglet: tab === "observations" ? "" : tab,
                      periode: period,
                      parcelle: parcel,
                      affichage: display === "cartes" ? "cartes" : "",
                    }).filter(([, v]) => v),
                  )}
                  filters={
                    <>
                      {tab === "alertes" ? null : <AutoSubmitSelect name="gravite" label="Gravité" value={severityParam} options={SEVERITIES} />}
                      <AutoSubmitSelect
                        name="type"
                        label="Catégorie"
                        value={type}
                        options={[["", "Catégorie : toutes"], ...(refs?.observation_types ?? []).map((t): [string, string] => [t.value, t.label])]}
                      />
                      <AutoSubmitSelect
                        name="culture"
                        label="Culture"
                        value={crop}
                        options={[["", "Culture : toutes"], ...(cropsResult.data ?? []).map((c): [string, string] => [c.id, c.name_fr])]}
                      />
                      <AutoSubmitSelect
                        name="photos"
                        label="Photos"
                        value={photos ? "1" : ""}
                        options={[
                          ["", "Photos : toutes"],
                          ["1", "Avec photos"],
                        ]}
                      />
                      {filtered ? (
                        <Link
                          href={href({ q: undefined, gravite: undefined, type: undefined, culture: undefined, parcelle: undefined, photos: undefined, page: undefined })}
                          className="text-[13px] font-bold text-forest hover:underline"
                        >
                          Effacer les filtres
                        </Link>
                      ) : null}
                    </>
                  }
                />

                {rows.length === 0 ? (
                  <Card className="mt-4 grid place-items-center px-6 py-14 text-center">
                    <span className="grid size-12 place-items-center rounded-2xl bg-deep text-gold">
                      <Eye className="size-6" aria-hidden />
                    </span>
                    <p className="mt-3 text-[17px] font-bold">
                      {tab === "alertes" ? "Aucune alerte" : filtered ? "Aucune observation pour ces filtres" : "Aucune observation pour le moment"}
                    </p>
                    <p className="mt-1 max-w-md text-[14px] text-muted">
                      {tab === "alertes"
                        ? `Aucune observation de gravité forte (${scopeLabel}).`
                        : filtered
                          ? "Retirez un filtre ou élargissez la période."
                          : campaign
                            ? `Rien n'a encore été relevé pendant la campagne ${campaign.name}. Choisissez « Toutes les campagnes » en haut pour voir l'historique.`
                            : "Les agents enregistrent leurs observations pendant les visites, depuis l'app terrain, même sans réseau."}
                    </p>
                  </Card>
                ) : (
                  <>
                    {/* Petits écrans, ou affichage « Cartes » : cartes. */}
                    <ul aria-label="Observations" className={cn("mt-4 space-y-3", display === "tableau" && "md:hidden")}>
                      {rows.map((o) => (
                        <ObservationCard key={o.id} o={o} refs={refs} />
                      ))}
                    </ul>
                    {display === "tableau" ? <ObservationTable rows={rows} refs={refs} detailHref={(id) => href({ voir: id })} /> : null}
                  </>
                )}

                {data.count > 0 ? (
                  <nav aria-label="Pages" className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[13px]">
                    <span className="text-muted">
                      Affichage{" "}
                      <strong className="tabular font-mono text-ink">
                        {first}–{last}
                      </strong>{" "}
                      sur <span className="tabular font-mono">{data.count}</span>
                    </span>
                    {data.previous || data.next ? (
                      <span className="flex items-center gap-2">
                        {data.previous ? (
                          <Link href={href({ page: page - 1 > 1 ? page - 1 : undefined })} className="inline-flex items-center gap-1 rounded-xl bg-canvas px-3 py-1.5 font-semibold shadow-card hover:shadow-pop">
                            <ChevronLeft className="size-4" aria-hidden /> Précédentes
                          </Link>
                        ) : null}
                        {data.next ? (
                          <Link href={href({ page: page + 1 })} className="inline-flex items-center gap-1 rounded-xl bg-canvas px-3 py-1.5 font-semibold shadow-card hover:shadow-pop">
                            Suivantes <ChevronRight className="size-4" aria-hidden />
                          </Link>
                        ) : null}
                      </span>
                    ) : null}
                  </nav>
                ) : null}
              </>
            ) : null}
          </section>

          {detail ? <ObservationDrawer o={detail} refs={refs} closeHref={href()} /> : null}
        </>
      )}
    </AppShell>
  );
}

function ObservationTable({ rows, refs, detailHref }: { rows: ObservationRow[]; refs: VisitRefs; detailHref: (id: string) => string }) {
  return (
    <div className="mt-4 hidden overflow-x-auto rounded-2xl bg-canvas shadow-card md:block">
      <table className="w-full min-w-[1040px] text-left text-[13.5px]">
        <thead>
          <tr className="border-b border-line text-[12px] font-bold text-muted">
            <th scope="col" className="px-4 py-3">Observation</th>
            <th scope="col" className="px-3 py-3">Date</th>
            <th scope="col" className="px-3 py-3">Parcelle</th>
            <th scope="col" className="px-3 py-3">Producteur</th>
            <th scope="col" className="px-3 py-3">Culture</th>
            <th scope="col" className="px-3 py-3">Catégorie et symptômes</th>
            <th scope="col" className="px-3 py-3">Agent</th>
            <th scope="col" className="px-3 py-3">Gravité</th>
            <th scope="col" className="px-4 py-3 text-right">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((o) => {
            const sev = o.severity ? SEVERITY_STYLE[o.severity] : null;
            const symptoms = Array.isArray(o.symptoms) ? (o.symptoms as string[]) : [];
            const photoCount = o.attachments.filter((a) => a.content_type.startsWith("image/")).length;
            return (
              <tr key={o.id} className="align-top hover:bg-surface/70">
                <td className="px-4 py-3">
                  <span className="tabular block font-mono text-[12.5px] font-semibold text-ink">{observationRef(o.id)}</span>
                  <span className={cn("mt-1 inline-flex items-center gap-1 text-[12px] font-semibold", photoCount ? "text-forest" : "text-muted")}>
                    <Camera className="size-3.5" aria-hidden />
                    {photoCount ? `${photoCount} photo${photoCount > 1 ? "s" : ""}` : "Sans photo"}
                  </span>
                </td>
                <td className="tabular px-3 py-3 whitespace-nowrap">{formatDate(o.observed_at)}</td>
                <td className="px-3 py-3">
                  <Link href={`/parcelles/${o.parcel.id}`} className="tabular font-mono text-[12.5px] font-semibold text-forest hover:underline">
                    {o.parcel.agroid ?? "AgroID en attente"}
                  </Link>
                  {o.parcel.name ? <span className="block max-w-40 truncate text-[12.5px] text-muted">{o.parcel.name}</span> : null}
                </td>
                <td className="px-3 py-3">
                  {o.producer ? (
                    <Link href={`/producteurs/${o.producer.id}`} className="font-semibold hover:text-forest hover:underline">
                      {o.producer.label}
                    </Link>
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </td>
                <td className="px-3 py-3">{o.crop_name || <span className="text-muted">—</span>}</td>
                <td className="px-3 py-3">
                  <span className="font-semibold">{labelOf(refs?.observation_types, o.observation_type)}</span>
                  {symptoms.length ? (
                    <span className="block max-w-56 truncate text-[12.5px] text-muted">{symptoms.map((s) => labelOf(refs?.symptoms, s)).join(", ")}</span>
                  ) : null}
                </td>
                <td className="px-3 py-3">{o.observed_by_name || <span className="text-muted">—</span>}</td>
                <td className="px-3 py-3">
                  {sev ? <span className={cn("rounded-full px-2.5 py-0.5 text-[12px] font-bold whitespace-nowrap", sev.className)}>{sev.label}</span> : <span className="text-muted">—</span>}
                </td>
                <td className="px-4 py-3 text-right">
                  <Link
                    href={detailHref(o.id)}
                    scroll={false}
                    className="inline-flex h-8 items-center rounded-lg bg-deep px-3 text-[12.5px] font-bold text-white hover:bg-forest focus-visible:outline-2 focus-visible:outline-gold"
                  >
                    Détails
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ObservationDrawer({ o, refs, closeHref }: { o: ObservationRow; refs: VisitRefs; closeHref: string }) {
  const sev = o.severity ? SEVERITY_STYLE[o.severity] : null;
  const symptoms = Array.isArray(o.symptoms) ? (o.symptoms as string[]) : [];
  const photos = o.attachments.filter((a) => a.content_type.startsWith("image/"));
  const date = new Date(o.observed_at).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" });
  return (
    <SideDrawer title={labelOf(refs?.observation_types, o.observation_type)} subtitle={`${observationRef(o.id)} · ${date}`} closeHref={closeHref}>
      <div className="flex flex-wrap items-center gap-2">
        {sev ? <span className={cn("rounded-full px-3 py-1 text-[13px] font-bold", sev.className)}>Gravité {sev.label.toLowerCase()}</span> : null}
        {o.affected_share ? <span className="rounded-full bg-subtle px-3 py-1 text-[13px] font-semibold">{labelOf(refs?.affected_share, o.affected_share)}</span> : null}
        {o.campaign ? <span className="rounded-full bg-deep px-3 py-1 text-[13px] font-bold text-gold">{o.campaign.label}</span> : null}
      </div>

      {photos.length ? (
        <ul className="mt-5 grid grid-cols-2 gap-2.5">
          {photos.map((a, i) => (
            <li key={a.id} className={cn(i === 0 && photos.length % 2 === 1 && "col-span-2")}>
              <a href={`/fichiers/${a.file_id}`} target="_blank" rel="noopener" className="block overflow-hidden rounded-xl bg-deep focus-visible:outline-2 focus-visible:outline-gold">
                {/* eslint-disable-next-line @next/next/no-img-element -- photo privée, servie par le Web OS */}
                <img src={`/fichiers/${a.file_id}`} alt={PURPOSE_LABELS[a.purpose] ?? "Photo"} className="aspect-[4/3] w-full object-cover" />
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-5 flex items-center gap-2 rounded-xl bg-surface px-4 py-3 text-[13.5px] text-muted">
          <Camera className="size-4" aria-hidden /> Aucune photo : un diagnostic demandera une nouvelle visite.
        </p>
      )}

      <h3 className="mt-6 text-[15px] font-bold">Ce qui a été relevé</h3>
      {symptoms.length ? (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {symptoms.map((s) => (
            <li key={s} className="rounded-lg bg-brand-50 px-2.5 py-1 text-[13px] font-semibold text-forest">
              {labelOf(refs?.symptoms, s)}
            </li>
          ))}
        </ul>
      ) : null}
      {o.description ? <p className="mt-2 text-[14px] leading-6">« {o.description} »</p> : null}
      {!symptoms.length && !o.description ? <p className="mt-2 text-[13.5px] text-muted">Pas de détail saisi.</p> : null}

      <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-5 gap-y-3 rounded-2xl bg-surface p-4 text-[13.5px]">
        <dt className="inline-flex items-center gap-2 font-semibold text-muted">
          <MapPin className="size-4" aria-hidden /> Parcelle
        </dt>
        <dd>
          <Link href={`/parcelles/${o.parcel.id}`} className="tabular font-mono font-semibold text-forest hover:underline">
            {o.parcel.agroid ?? "AgroID en attente"}
          </Link>
          {o.parcel.name ? <span className="block text-muted">{o.parcel.name}</span> : null}
        </dd>
        <dt className="inline-flex items-center gap-2 font-semibold text-muted">
          <Sprout className="size-4" aria-hidden /> Culture
        </dt>
        <dd className="font-semibold">
          {o.crop_name || "—"}
          {o.observed_stage ? <span className="block font-medium text-muted">{labelOf(refs?.stages, o.observed_stage)}</span> : null}
        </dd>
        {o.cultivation_unit ? (
          <>
            <dt className="font-semibold text-muted">Unité</dt>
            <dd className="font-semibold">{o.cultivation_unit.label}</dd>
          </>
        ) : null}
        <dt className="font-semibold text-muted">Relevé par</dt>
        <dd className="font-semibold">{o.observed_by_name || "—"}</dd>
      </dl>

      <div className="mt-6 flex flex-wrap gap-2">
        <Link href={`/observations/${o.id}`} className="inline-flex h-10 items-center rounded-xl bg-deep px-4 text-[14px] font-bold text-white hover:bg-forest">
          Fiche complète
        </Link>
        <Link href={`/parcelles/${o.parcel.id}`} className="inline-flex h-10 items-center rounded-xl border border-line-strong px-4 text-[14px] font-bold hover:bg-surface">
          Parcelle et visites
        </Link>
      </div>
    </SideDrawer>
  );
}
