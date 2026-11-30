import { Camera, ChevronLeft, ChevronRight, Eye, MapPin, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { AppShell, PageHeader, Stat, StatRow } from "@/components/app-shell";
import { AutoSubmitSelect } from "@/components/auto-submit-select";
import { ListToolbar } from "@/components/list-toolbar";
import { ObservationCard, type ObservationRow, SymptomBars } from "@/components/observation-card";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";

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
  ["", "Période : tout"],
  ["7", "7 derniers jours"],
  ["30", "30 derniers jours"],
  ["90", "3 derniers mois"],
];

const isoDaysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

export default async function ObservationsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").slice(0, 80);
  const severity = SEVERITIES.some(([v]) => v === sp.gravite) ? (sp.gravite as string) : "";
  const period = PERIODS.some(([v]) => v === sp.periode) ? (sp.periode as string) : "";
  const type = /^[a-z_]{2,32}$/.test(sp.type ?? "") ? (sp.type as string) : "";
  const crop = UUID.test(sp.culture ?? "") ? (sp.culture as string) : "";
  const parcel = UUID.test(sp.parcelle ?? "") ? (sp.parcelle as string) : "";
  const photos = sp.photos === "1";
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);

  const ctx = await loadOrgContext();
  const filters = {
    q: q || undefined,
    severity: severity || undefined,
    type: type || undefined,
    crop: crop || undefined,
    parcel: parcel || undefined,
    since: period ? isoDaysAgo(Number(period)) : undefined,
    photos: photos ? true : undefined,
  };
  const [listResult, summaryResult, refsResult, cropsResult, allResult] = await Promise.all([
    ctx.api.GET("/api/v1/observations/", { params: { header: ctx.header, query: { ...filters, page } } }),
    ctx.api.GET("/api/v1/observations/summary/", { params: { header: ctx.header, query: filters } }),
    ctx.api.GET("/api/v1/visits/referentials/", { params: { header: ctx.header } }),
    ctx.api.GET("/api/v1/crops/"),
    ctx.api.GET("/api/v1/observations/summary/", { params: { header: ctx.header } }),
  ]);
  const data = listResult.data;
  const summary = summaryResult.data;
  const refs = refsResult.data ?? null;
  const filtered = Boolean(q || severity || period || type || crop || parcel || photos);
  const query = (p: number) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries({ q, gravite: severity, periode: period, type, culture: crop, parcelle: parcel })) if (v) u.set(k, v);
    if (photos) u.set("photos", "1");
    if (p > 1) u.set("page", String(p));
    return `/observations${u.size ? `?${u}` : ""}`;
  };

  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/observations"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "Observations terrain"]}
    >
      <PageHeader
        context={`${ctx.org.name} · ${ctx.typeLabel}`}
        title="Observations terrain"
        description="Ce que les agents relèvent au champ : ravageurs, maladies, état des cultures, dégâts, avec leurs photos."
      />

      {!data || !summary ? (
        <Alert tone="info" className="mt-6">
          Les observations ne sont pas accessibles avec votre rôle.
        </Alert>
      ) : (
        <>
          <StatRow>
            <Stat label="Observations" icon={Eye} value={String(summary.total)} hint={`dont ${summary.last_7_days} ces 7 derniers jours`} />
            <Stat
              label="Gravité forte"
              icon={TriangleAlert}
              iconTone="gold"
              value={String(summary.high)}
              valueTone={summary.high ? "warning" : undefined}
              hint={`${summary.medium} de gravité moyenne`}
              href={severity === "high" ? undefined : "/observations?gravite=high"}
            />
            <Stat label="Avec photos" icon={Camera} value={String(summary.with_photos)} hint="prêtes pour le diagnostic" href={photos ? undefined : "/observations?photos=1"} />
            <Stat label="Parcelles concernées" icon={MapPin} value={String(summary.parcels)} hint={filtered ? "avec ces filtres" : "depuis le début"} />
          </StatRow>

          <ListToolbar
            action="/observations"
            q={q}
            placeholder="AgroID, nom de parcelle ou description…"
            count={data.count}
            total={allResult.data?.total ?? data.count}
            noun="observations"
            filters={
              <>
                <AutoSubmitSelect name="gravite" label="Gravité" value={severity} options={SEVERITIES} />
                <AutoSubmitSelect
                  name="type"
                  label="Type"
                  value={type}
                  options={[["", "Type : tous"], ...(refs?.observation_types ?? []).map((t): [string, string] => [t.value, t.label])]}
                />
                <AutoSubmitSelect
                  name="culture"
                  label="Culture"
                  value={crop}
                  options={[["", "Culture : toutes"], ...(cropsResult.data ?? []).map((c): [string, string] => [c.id, c.name_fr])]}
                />
                <AutoSubmitSelect name="periode" label="Période" value={period} options={PERIODS} />
                <AutoSubmitSelect
                  name="photos"
                  label="Photos"
                  value={photos ? "1" : ""}
                  options={[
                    ["", "Photos : toutes"],
                    ["1", "Avec photos"],
                  ]}
                />
                {parcel ? <input type="hidden" name="parcelle" value={parcel} /> : null}
                {filtered ? (
                  <Link href="/observations" className="text-[13px] font-bold text-forest hover:underline">
                    Effacer les filtres
                  </Link>
                ) : null}
              </>
            }
          />

          <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
            <div>
              {data.results.length ? (
                <ul aria-label="Observations" className="space-y-3">
                  {(data.results as ObservationRow[]).map((o) => (
                    <ObservationCard key={o.id} o={o} refs={refs} />
                  ))}
                </ul>
              ) : (
                <Card className="grid place-items-center px-6 py-14 text-center">
                  <span className="grid size-12 place-items-center rounded-2xl bg-deep text-gold">
                    <Eye className="size-6" aria-hidden />
                  </span>
                  <p className="mt-3 text-[17px] font-bold">{filtered ? "Aucune observation pour ces filtres" : "Aucune observation pour le moment"}</p>
                  <p className="mt-1 max-w-md text-[14px] text-muted">
                    {filtered
                      ? "Élargissez la période ou retirez un filtre."
                      : "Les agents enregistrent leurs observations pendant les visites, depuis l'app terrain, même sans réseau."}
                  </p>
                </Card>
              )}
              {data.previous || data.next ? (
                <nav aria-label="Pages" className="mt-4 flex items-center justify-end gap-2 text-[13px]">
                  {data.previous ? (
                    <Link href={query(page - 1)} className="inline-flex items-center gap-1 rounded-xl bg-canvas px-3 py-1.5 shadow-card hover:shadow-pop">
                      <ChevronLeft className="size-4" aria-hidden /> Précédentes
                    </Link>
                  ) : null}
                  <span className="text-muted">
                    Page {page} / {Math.max(1, Math.ceil(data.count / PAGE_SIZE))}
                  </span>
                  {data.next ? (
                    <Link href={query(page + 1)} className="inline-flex items-center gap-1 rounded-xl bg-canvas px-3 py-1.5 shadow-card hover:shadow-pop">
                      Suivantes <ChevronRight className="size-4" aria-hidden />
                    </Link>
                  ) : null}
                </nav>
              ) : null}
            </div>
            <aside className="h-fit space-y-4 xl:sticky xl:top-20">
              <Card className="p-5">
                <h2 className="text-[16px]">Symptômes les plus fréquents</h2>
                <p className="mt-0.5 text-[12.5px] font-semibold text-muted">{filtered ? "Avec les filtres choisis" : "Toutes les observations"}</p>
                <div className="mt-4">
                  <SymptomBars items={summary.top_symptoms} />
                </div>
              </Card>
            </aside>
          </div>
        </>
      )}
    </AppShell>
  );
}
