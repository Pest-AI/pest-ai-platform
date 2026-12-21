import { CalendarRange, CircleAlert, CircleCheck, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { ADMIN_NAV } from "@/lib/navigation";
import {
  REFERENCE_STATUS,
  phaseOf,
  pickYear,
  yearOptions,
} from "@/lib/reference-campaigns";
import { formatDate } from "@/lib/spaces";
import { cn } from "@/lib/utils";

import { changeStatus, createReference } from "./actions";

export const metadata: Metadata = {
  title: "Campagnes types · Console d'administration",
};

const BASE = "/admin/campagnes-types";
const SEASONS: [string, string][] = [
  ["rainy", "Hivernage"],
  ["cold_dry", "Contre-saison froide"],
  ["hot_dry", "Contre-saison chaude"],
  ["other", "Autre"],
];
const field =
  "mt-1 h-11 w-full rounded-xl border border-line-strong bg-canvas px-3 text-[14px] focus:border-brand-600 focus:outline-none";

/**
 * Campagnes types (lot 24E) : PEST AI prépare chaque saison des campagnes de référence par zone
 * agroécologique et spéculation. On choisit la zone : ses campagnes actuelles (pas encore
 * terminées à la date du jour) s'affichent, pour l'année en cours par défaut.
 */
export default async function ReferenceCampaignsPage({
  searchParams,
}: {
  searchParams: Promise<{
    zone?: string;
    annee?: string;
    toutes?: string;
    nouvelle?: string;
    proposition?: string;
    erreur?: string;
    ok?: string;
  }>;
}) {
  const sp = await searchParams;
  const api = await getApi();
  const { data: me } = await api.GET("/api/v1/me/");
  if (!me) redirect("/connexion?erreur=session");
  if (!me.is_platform_admin) redirect("/espaces?erreur=acces");

  const [zonesResult, cropsResult, itinerariesResult] = await Promise.all([
    api.GET("/api/v1/knowledge/zones/"),
    api.GET("/api/v1/crops/"),
    api.GET("/api/v1/knowledge/itineraries/", {
      params: { query: { status: "validated" } },
    }),
  ]);
  const zones = zonesResult.data ?? [];
  const zone = zones.some((z) => z.code === sp.zone)
    ? sp.zone!
    : (zones[0]?.code ?? "");
  const year = pickYear(sp.annee);
  const all = sp.toutes === "1";
  // Lot 24G : campagnes possibles de l'année d'après les calendriers culturaux validés.
  const { data: proposalData } = zone
    ? await api.GET("/api/v1/platform/calendar-campaigns/", {
        params: { query: { zone, year } },
      })
    : { data: [] };
  const proposals = proposalData ?? [];
  const pre = proposals.find((p) => p.calendar === sp.proposition) ?? null;
  const preItineraries = new Set(pre?.itineraries.map((i) => i.id) ?? []);
  const today = new Date().toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Dakar",
  });
  const { data: refs } = await api.GET(
    "/api/v1/platform/reference-campaigns/",
    {
      params: {
        query: {
          zone: zone || undefined,
          year,
          current: all ? undefined : true,
        },
      },
    },
  );
  // Lot 31 : un élément retiré disparaît des listes (il reste en base pour l'historique).
  const rows = (refs ?? []).filter((r) => r.status !== "retired");
  const crops = cropsResult.data ?? [];
  const itineraries = (itinerariesResult.data ?? []).filter(
    (i) => !i.zone || i.zone.code === zone,
  );
  const zoneName = zones.find((z) => z.code === zone)?.name ?? "";
  const link = (extra: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    const merged = {
      zone,
      annee: String(year),
      toutes: all ? "1" : undefined,
      ...extra,
    };
    for (const [k, v] of Object.entries(merged)) if (v) q.set(k, v);
    return `${BASE}?${q}`;
  };
  const keep = (
    <>
      <input type="hidden" name="f_zone" value={zone} />
      <input type="hidden" name="f_annee" value={String(year)} />
      <input type="hidden" name="f_toutes" value={all ? "1" : ""} />
    </>
  );

  return (
    <AppShell
      nav={ADMIN_NAV}
      activeHref={BASE}
      workspace={{
        name: "Console d'administration",
        roleLabel: "Plateforme PEST AI",
        initials: "PA",
        dark: true,
      }}
      user={{
        firstName: me.first_name,
        lastName: me.last_name,
        roleLabel: "Super-admin",
      }}
      breadcrumbs={[
        "Console d'administration",
        "Organisations",
        "Campagnes types",
      ]}
      spaceLabel="Console Admin"
      search={null}
    >
      <PageHeader
        context="Plateforme PEST AI · Console d'administration"
        title="Campagnes types"
        description="Campagnes de référence préparées par PEST AI pour chaque zone et chaque saison. Une organisation de la zone y est affectée : sa campagne en hérite (dates, spéculations)."
        actions={
          <Button asChild variant="gold">
            <Link href={`${link({ nouvelle: "1" })}#nouvelle`}>
              <Plus aria-hidden />
              Nouvelle campagne type
            </Link>
          </Button>
        }
      />

      {sp.erreur ? (
        <p
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-xl bg-danger/10 px-4 py-3 text-[14px] text-danger"
        >
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {sp.erreur}
        </p>
      ) : sp.ok ? (
        <p
          role="status"
          className="mb-4 flex items-start gap-2 rounded-xl bg-brand-50 px-4 py-3 text-[14px]"
        >
          <CircleCheck
            className="mt-0.5 size-4 shrink-0 text-forest"
            aria-hidden
          />
          {sp.ok}
        </p>
      ) : null}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="text-[13px] font-semibold">Zone</span>
        {zones.map((z) => (
          <Link
            key={z.code}
            href={link({ zone: z.code })}
            aria-current={z.code === zone ? "page" : undefined}
            className={cn(
              "rounded-full border px-4 py-2 text-[14px] font-semibold",
              z.code === zone
                ? "border-forest bg-forest text-white"
                : "border-line-strong hover:border-forest/40",
            )}
          >
            {z.name}
          </Link>
        ))}
        <span className="mx-2 h-6 w-px bg-line" aria-hidden />
        <span className="text-[13px] font-semibold">Année</span>
        {yearOptions().map((y) => (
          <Link
            key={y}
            href={link({ annee: String(y) })}
            aria-current={y === year ? "page" : undefined}
            className={cn(
              "rounded-full border px-3 py-2 text-[14px] font-semibold",
              y === year
                ? "border-forest bg-forest text-white"
                : "border-line-strong hover:border-forest/40",
            )}
          >
            {y}
          </Link>
        ))}
        <span className="flex-1" />
        <Link
          href={link({ toutes: all ? undefined : "1" })}
          className="text-[13px] font-bold text-brand-700 hover:underline"
        >
          {all
            ? "Seulement les campagnes actuelles"
            : "Afficher aussi les campagnes terminées"}
        </Link>
      </div>

      <section
        aria-label="Campagnes possibles selon le calendrier cultural"
        className="mb-6"
      >
        <h2 className="text-[17px] font-bold">
          Campagnes possibles en {year} selon le calendrier cultural, {zoneName}
        </h2>
        <p className="mt-1 text-[13.5px] text-muted">
          Au {today}. Dates calculées depuis les calendriers culturaux validés :
          ouverture 35 jours avant les semis (ouverture, préparation,
          enrôlement), fin après la récolte la plus tardive et le bilan.
        </p>
        {proposals.length ? (
          <ul className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
            {proposals.map((p) => (
              <li
                key={p.calendar}
                className="rounded-[20px] bg-canvas p-4 shadow-card"
              >
                <p className="text-[12.5px] text-muted">
                  {p.season_label} {p.year}
                </p>
                <p className="text-[15px] font-bold">{p.crop.name}</p>
                <WindowNote window={p.window} />
                <dl className="mt-2 space-y-1 text-[13px]">
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Ouverture</dt>
                    <dd className="font-semibold">
                      {formatDate(p.start_date)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Semis</dt>
                    <dd className="font-semibold">
                      {formatDate(p.sowing_start)} au {formatDate(p.sowing_end)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Fin (bilan compris)</dt>
                    <dd className="font-semibold">{formatDate(p.end_date)}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Itinéraires validés</dt>
                    <dd className="text-right font-semibold">
                      {p.itineraries.length
                        ? p.itineraries.map((i) => i.name).join(", ")
                        : "Aucun"}
                    </dd>
                  </div>
                </dl>
                <div className="mt-3">
                  {p.reference ? (
                    <span className="text-[13px] font-semibold text-forest">
                      Campagne type déjà préparée : {p.reference.name}
                    </span>
                  ) : p.window.state === "past" ||
                    p.window.state === "too_late" ? (
                    <span className="text-[13px] text-muted">
                      Trop tard pour cette année.
                    </span>
                  ) : (
                    <Button asChild size="sm">
                      <Link
                        href={`${link({ nouvelle: "1", proposition: p.calendar })}#nouvelle`}
                      >
                        Préparer cette campagne type
                      </Link>
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 rounded-2xl border border-dashed border-line-strong px-4 py-4 text-[14px] text-muted">
            Aucun calendrier cultural validé pour {zoneName || "cette zone"}.
            Les agronomes les saisissent dans Agronomie, Référentiels, «
            Calendriers culturaux » : aucune date n’est inventée.
          </p>
        )}
      </section>

      <h2 className="mb-3 text-[17px] font-bold">Campagnes types préparées</h2>
      {rows.length === 0 ? (
        <Card className="p-8 text-center">
          <CalendarRange className="mx-auto size-8 text-muted" aria-hidden />
          <p className="mt-3 font-semibold">
            Aucune campagne type {all ? "" : "actuelle "}pour{" "}
            {zoneName || "cette zone"} en {year}.
          </p>
          <p className="mt-1 text-[14px] text-muted">
            Préparez-en une avec l’agronome : zone, saison, spéculations,
            fenêtre de semis et fin de campagne.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {rows.map((r) => {
            const status = REFERENCE_STATUS[r.status] ?? {
              label: r.status,
              tone: "neutral" as const,
            };
            const phase = phaseOf(r);
            return (
              <Card key={r.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[12.5px] text-muted">
                      {r.season_label} {r.year}, {r.zone_name}
                    </p>
                    <h2 className="text-[17px] font-bold">{r.name}</h2>
                  </div>
                  <div className="flex gap-2">
                    <StatusPill tone={status.tone}>{status.label}</StatusPill>
                    <StatusPill tone={phase.tone}>{phase.label}</StatusPill>
                  </div>
                </div>
                <WindowNote window={r.window} />
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[13.5px]">
                  <div>
                    <dt className="text-muted">Spéculations</dt>
                    <dd className="font-semibold">
                      {r.crop_details.map((c) => c.name).join(", ")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Campagne</dt>
                    <dd className="font-semibold">
                      {formatDate(r.start_date)} au {formatDate(r.end_date)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Fenêtre de semis</dt>
                    <dd className="font-semibold">
                      {formatDate(r.sowing_start)} au {formatDate(r.sowing_end)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Organisations affectées</dt>
                    <dd className="font-semibold">{r.campaigns_count}</dd>
                  </div>
                  {r.itinerary_details.length ? (
                    <div className="col-span-2">
                      <dt className="text-muted">Itinéraires techniques</dt>
                      <dd className="font-semibold">
                        {r.itinerary_details
                          .map((i) => `${i.name} (v${i.version})`)
                          .join(", ")}
                      </dd>
                    </div>
                  ) : null}
                  {r.notes ? (
                    <div className="col-span-2">
                      <dt className="text-muted">Notes</dt>
                      <dd>{r.notes}</dd>
                    </div>
                  ) : null}
                </dl>
                {r.status !== "retired" ? (
                  <form
                    action={changeStatus}
                    className="mt-4 flex gap-2 border-t border-line pt-4"
                  >
                    {keep}
                    <input type="hidden" name="id" value={r.id} />
                    {r.status === "draft" ? (
                      <Button type="submit" name="op" value="publish" size="sm">
                        Publier
                      </Button>
                    ) : null}
                    <Button
                      type="submit"
                      name="op"
                      value="retire"
                      size="sm"
                      variant="secondary"
                    >
                      Retirer
                    </Button>
                  </form>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}

      <details
        id="nouvelle"
        open={sp.nouvelle === "1"}
        key={pre?.calendar ?? "vierge"}
        className="mt-6 rounded-2xl bg-canvas p-5 shadow-card sm:p-7"
      >
        <summary className="cursor-pointer text-[17px] font-bold">
          Nouvelle campagne type
        </summary>
        {pre ? (
          <p className="mt-3 rounded-xl bg-brand-50 px-4 py-3 text-[13.5px]">
            Préremplie d’après le calendrier cultural ({pre.crop.name},{" "}
            {pre.season_label.toLowerCase()}) : dates et itinéraires validés.
            Vérifiez puis enregistrez.
            {pre.source ? ` Source du calendrier : ${pre.source}.` : ""}
          </p>
        ) : null}
        <form
          action={createReference}
          className="mt-4 grid gap-4 sm:grid-cols-2"
        >
          {keep}
          <label className="block sm:col-span-2">
            <span className="text-[13px] font-semibold">Nom</span>
            <input
              name="name"
              required
              defaultValue={pre?.name}
              placeholder="Oignon de contre-saison froide, Niayes"
              className={field}
            />
          </label>
          <label className="block">
            <span className="text-[13px] font-semibold">
              Zone agroécologique
            </span>
            <select name="zone" defaultValue={zone} className={field}>
              {zones.map((z) => (
                <option key={z.code} value={z.code}>
                  {z.name}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[13px] font-semibold">Saison</span>
              <select
                name="season_type"
                defaultValue={pre?.season_type ?? "cold_dry"}
                className={field}
              >
                {SEASONS.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-[13px] font-semibold">Année</span>
              <select
                name="year"
                defaultValue={String(pre?.year ?? year)}
                className={field}
              >
                {yearOptions().map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <fieldset className="sm:col-span-2">
            <legend className="text-[13px] font-semibold">Spéculations</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {crops.map((c) => (
                <label
                  key={c.code}
                  className="cursor-pointer rounded-full border border-line-strong px-4 py-2 text-[14px] font-semibold has-checked:border-forest has-checked:bg-forest has-checked:text-white"
                >
                  <input
                    type="checkbox"
                    name="crops"
                    value={c.code}
                    defaultChecked={pre?.crop.code === c.code}
                    className="sr-only"
                  />
                  {c.name_fr}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block">
            <span className="text-[13px] font-semibold">
              Début de la campagne
            </span>
            <input
              name="start_date"
              type="date"
              required
              defaultValue={pre?.start_date}
              className={field}
            />
          </label>
          <label className="block">
            <span className="text-[13px] font-semibold">
              Fin de la campagne (bilan compris)
            </span>
            <input
              name="end_date"
              type="date"
              required
              defaultValue={pre?.end_date}
              className={field}
            />
          </label>
          <label className="block">
            <span className="text-[13px] font-semibold">Semis à partir du</span>
            <input
              name="sowing_start"
              type="date"
              required
              defaultValue={pre?.sowing_start}
              className={field}
            />
          </label>
          <label className="block">
            <span className="text-[13px] font-semibold">Semis jusqu’au</span>
            <input
              name="sowing_end"
              type="date"
              required
              defaultValue={pre?.sowing_end}
              className={field}
            />
          </label>
          <fieldset className="sm:col-span-2">
            <legend className="text-[13px] font-semibold">
              Itinéraires techniques validés{" "}
              <span className="font-normal text-muted">(facultatif)</span>
            </legend>
            {itineraries.length ? (
              <div className="mt-2 grid gap-1 sm:grid-cols-2">
                {itineraries.map((i) => (
                  <label
                    key={i.id}
                    className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[14px] hover:bg-surface"
                  >
                    <input
                      type="checkbox"
                      name="itineraries"
                      value={i.id}
                      defaultChecked={preItineraries.has(i.id)}
                      className="size-4 accent-forest"
                    />
                    <span>
                      {i.name}{" "}
                      <span className="text-[12px] text-muted">
                        {i.crop.name_fr}, v{i.version}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            ) : (
              <p className="mt-1 text-[13px] text-muted">
                Aucun itinéraire validé pour cette zone. Les agronomes les
                valident dans Agronomie, Référentiels.
              </p>
            )}
          </fieldset>
          <label className="block sm:col-span-2">
            <span className="text-[13px] font-semibold">
              Notes (facultatif)
            </span>
            <textarea
              name="notes"
              rows={3}
              className={cn(field, "h-auto py-2")}
            />
          </label>
          <div className="flex items-center gap-3 sm:col-span-2">
            <Button type="submit">Enregistrer en brouillon</Button>
            <span className="text-[13px] text-muted">
              Elle sera proposée aux organisations une fois publiée.
            </span>
          </div>
        </form>
      </details>
    </AppShell>
  );
}

const WINDOW_TONE: Record<string, string> = {
  upcoming: "bg-surface text-ink",
  open: "bg-brand-50 text-forest",
  late: "bg-warning-bg text-warning",
  too_late: "bg-danger/10 text-danger",
  past: "bg-surface text-muted",
};

/** État de la campagne à la date du jour et conseil : vaut-il encore la peine d'enrôler ? */
function WindowNote({
  window,
}: {
  window: { state: string; label: string; advice: string };
}) {
  return (
    <div
      className={cn(
        "mt-2 rounded-xl px-3 py-2 text-[13px]",
        WINDOW_TONE[window.state] ?? "bg-surface",
      )}
    >
      <p className="font-bold">{window.label}</p>
      <p className="mt-0.5">{window.advice}</p>
    </div>
  );
}
