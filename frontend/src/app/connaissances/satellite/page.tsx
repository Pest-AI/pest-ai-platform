import { Layers } from "lucide-react";
import type { Metadata } from "next";

import { PageHeader } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { getKnowledgeAccess } from "@/lib/knowledge";
import { shortDate } from "@/lib/vegetation";

import { KnowledgeShell } from "../shell";
import { decideCurve, proposeCurve, updateRule } from "./actions";

export const metadata: Metadata = { title: "Satellite : courbes et règles" };

const SEASONS: [string, string][] = [
  ["", "Toutes saisons"],
  ["rainy", "Hivernage"],
  ["cold_dry", "Contre-saison froide"],
  ["hot_dry", "Contre-saison chaude"],
];
const SEASON_LABEL = Object.fromEntries(SEASONS);
const fr = (n: number) =>
  n.toLocaleString("fr-FR", { maximumFractionDigits: 3 });

/** Libellés des seuils (les clés restent celles du moteur). */
const PARAM_LABELS: Record<string, string> = {
  day_min: "Jour min. après semis",
  day_max: "Jour max. après semis",
  below_neighbors_pct: "Écart sous les voisines (%)",
  cooldown_days: "Repos entre deux alertes (jours)",
  max_change_pct: "Progression max. du NDVI (%)",
  ndmi_max: "NDMI max.",
  dry_days_urgent: "Jours secs pour « urgent »",
  drop_pct: "Baisse du NDVI (%)",
  urgent_drop_pct: "Baisse « urgente » (%)",
  max_gap_days: "Écart max. entre passages (jours)",
  zone_drop_pct: "Baisse de la zone (%)",
  spread_min: "Écart p90 − p10 min.",
  ndvi_min: "NDVI moyen min.",
  harvest_within_days: "Récolte dans (jours)",
  day_min_without_date: "Jour min. sans date de récolte",
  decline_from_peak_pct: "Baisse depuis le maximum (%)",
  ndvi_max: "NDVI max.",
  min_passes: "Passages fiables min.",
};

/**
 * Lot 44C : référentiel satellite. Courbes de végétation (fourchette normale du NDVI par jour
 * depuis le semis) et seuils des règles R1 à R7. Un agronome PEST AI propose ; un agronome
 * principal valide, retire et règle les seuils.
 */
export default async function SatelliteReferentialPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const access = await getKnowledgeAccess();
  const api = await getApi();
  const [curves, rules, crops] = await Promise.all([
    api.GET("/api/v1/satellite/curves/"),
    api.GET("/api/v1/satellite/rules/"),
    api.GET("/api/v1/crops/"),
  ]);
  const cropOptions = (crops.data ?? []) as { code: string; name_fr: string }[];

  return (
    <KnowledgeShell
      breadcrumbs={["Satellite"]}
      activeHref="/connaissances/satellite"
    >
      <PageHeader
        context="Référentiels"
        title="Satellite : courbes et règles"
        description="La fourchette normale de chaque culture et les seuils du moteur d'alertes. Rien ne sert tant qu'un agronome principal ne l'a pas validé."
      />

      {sp.fait ? (
        <p className="mb-4 rounded-xl bg-success-bg px-4 py-2.5 text-[13.5px] text-success">
          {sp.fait === "proposee"
            ? "Courbe proposée : elle attend la validation d'un agronome principal."
            : sp.fait === "validee"
              ? "Courbe validée : elle remplace l'ancienne et sert dès le prochain calcul."
              : sp.fait === "retiree"
                ? "Courbe retirée."
                : "Règle enregistrée."}
        </p>
      ) : null}
      {sp.erreur ? (
        <p className="mb-4 rounded-xl bg-danger-bg px-4 py-2.5 text-[13.5px] text-danger">
          {sp.erreur === "points"
            ? "Points illisibles : une ligne par point, « jour ; bas ; haut »."
            : sp.erreur === "403"
              ? "Réservé aux agronomes principaux."
              : "Enregistrement refusé : vérifiez les valeurs (jours croissants, bas ≤ haut)."}
        </p>
      ) : null}

      <Card className="rounded-2xl p-5">
        <h2 className="flex items-center gap-2 text-[16px] font-semibold">
          <Layers className="size-4 text-leaf" aria-hidden />
          Courbes de végétation
        </h2>
        <p className="mt-1 text-[13px] text-muted">
          Fourchette normale du NDVI selon les jours depuis le semis. Une courbe
          validée ne se modifie plus : on en propose une nouvelle, qui la
          remplace à sa validation.
        </p>
        <ul className="mt-4 space-y-3">
          {(curves.data ?? []).map((c) => (
            <li key={c.id} className="rounded-xl border border-line p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[14px] font-semibold">
                  {c.crop_name} · {c.agro_zone_name ?? "toutes zones"} ·{" "}
                  {SEASON_LABEL[c.season_type ?? ""] ?? c.season_type}
                </p>
                <StatusPill
                  tone={c.status === "validated" ? "success" : "warning"}
                >
                  {c.status === "validated" ? "Validée" : "Proposée"}
                </StatusPill>
              </div>
              <p className="tabular mt-2 font-mono text-[12.5px] text-muted">
                {c.points
                  .map((p) => `j${p.day} ${fr(p.low)}–${fr(p.high)}`)
                  .join(" · ")}
              </p>
              <p className="mt-1 text-[12.5px] text-muted">
                {c.source || "Source non renseignée"}
                {c.validated_by_name && c.validated_at
                  ? ` · validée par ${c.validated_by_name} le ${shortDate(c.validated_at)}`
                  : ""}
              </p>
              {access.can_validate ? (
                <form action={decideCurve} className="mt-3 flex gap-2">
                  <input type="hidden" name="id" value={c.id} />
                  {c.status === "proposed" ? (
                    <button
                      type="submit"
                      name="decision"
                      value="validate"
                      className="inline-flex h-9 items-center rounded-full bg-forest px-4 text-[13px] font-bold text-white hover:bg-brand-700"
                    >
                      Valider
                    </button>
                  ) : null}
                  <button
                    type="submit"
                    name="decision"
                    value="retire"
                    className="inline-flex h-9 items-center rounded-full border border-line-strong px-4 text-[13px] font-semibold hover:bg-surface"
                  >
                    Retirer
                  </button>
                </form>
              ) : null}
            </li>
          ))}
          {curves.data && curves.data.length === 0 ? (
            <li className="text-[13px] text-muted">
              Aucune courbe pour le moment.
            </li>
          ) : null}
        </ul>

        {access.can_manage ? (
          <form
            action={proposeCurve}
            className="mt-5 grid gap-3 rounded-xl bg-surface p-4 sm:grid-cols-2"
          >
            <p className="text-[14px] font-semibold sm:col-span-2">
              Proposer une courbe
            </p>
            <label className="text-[13px]">
              Culture
              <select
                name="crop"
                required
                className="mt-1 h-10 w-full rounded-lg border border-line bg-canvas px-2"
              >
                {cropOptions.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name_fr}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-[13px]">
              Saison
              <select
                name="season_type"
                className="mt-1 h-10 w-full rounded-lg border border-line bg-canvas px-2"
              >
                {SEASONS.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-[13px] sm:col-span-2">
              Points (une ligne par point : jour ; bas ; haut)
              <textarea
                name="points"
                required
                rows={5}
                placeholder={
                  "0 ; 0,10 ; 0,25\n30 ; 0,30 ; 0,50\n60 ; 0,65 ; 0,85"
                }
                className="tabular mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 font-mono text-[13px]"
              />
            </label>
            <label className="text-[13px] sm:col-span-2">
              Source
              <input
                name="source"
                maxLength={300}
                placeholder="Essais, littérature, campagne précédente…"
                className="mt-1 h-10 w-full rounded-lg border border-line bg-canvas px-3"
              />
            </label>
            <button
              type="submit"
              className="inline-flex h-10 w-fit items-center rounded-full bg-forest px-5 text-[14px] font-bold text-white hover:bg-brand-700"
            >
              Proposer
            </button>
          </form>
        ) : null}
      </Card>

      <Card className="mt-4 rounded-2xl p-5">
        <h2 className="text-[16px] font-semibold">
          Règles d&apos;alerte (R1 à R7)
        </h2>
        <p className="mt-1 text-[13px] text-muted">
          Seuils proposés au départ, à relire. Première campagne en mode
          observation : chaque alerte passe par un agronome, et les rejets
          servent à régler ces seuils.
        </p>
        <ul className="mt-4 space-y-3">
          {(rules.data ?? []).map((r) => {
            const params = (r.params ?? {}) as Record<string, number>;
            const defaults = (r.default_params ?? {}) as Record<string, number>;
            return (
              <li key={r.code} className="rounded-xl border border-line p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[14px] font-semibold">
                    {r.code} · {r.name}
                  </p>
                  <span className="flex gap-1.5">
                    {!r.enabled ? (
                      <StatusPill tone="neutral">Désactivée</StatusPill>
                    ) : null}
                    <StatusPill
                      tone={r.params_validated ? "success" : "warning"}
                    >
                      {r.params_validated
                        ? "Seuils validés"
                        : "Seuils à valider"}
                    </StatusPill>
                  </span>
                </div>
                <p className="mt-1 text-[13px] text-muted">{r.description}</p>
                <p className="mt-1 text-[12.5px]">
                  <span className="font-semibold">Action : </span>
                  {r.action}{" "}
                  <span className="text-muted">({r.recipients})</span>
                </p>
                <form action={updateRule} className="mt-3">
                  <input type="hidden" name="code" value={r.code} />
                  <div className="grid gap-2 sm:grid-cols-3">
                    {Object.keys(defaults).map((key) => (
                      <label key={key} className="text-[12.5px] text-muted">
                        {PARAM_LABELS[key] ?? key}
                        <input
                          name={`p:${key}`}
                          defaultValue={String(params[key] ?? defaults[key])}
                          disabled={!access.can_validate}
                          inputMode="decimal"
                          className="tabular mt-1 h-9 w-full rounded-lg border border-line bg-canvas px-2 font-mono text-[13px] text-ink disabled:bg-surface"
                        />
                      </label>
                    ))}
                  </div>
                  {access.can_validate ? (
                    <div className="mt-3 flex flex-wrap items-center gap-4 text-[13px]">
                      <label className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          name="enabled"
                          defaultChecked={r.enabled}
                        />
                        Active
                      </label>
                      <label className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          name="params_validated"
                          defaultChecked={r.params_validated}
                        />
                        Seuils validés
                      </label>
                      <button
                        type="submit"
                        className="inline-flex h-9 items-center rounded-full border border-line-strong px-4 text-[13px] font-semibold hover:bg-surface"
                      >
                        Enregistrer
                      </button>
                    </div>
                  ) : null}
                </form>
              </li>
            );
          })}
        </ul>
      </Card>
    </KnowledgeShell>
  );
}
