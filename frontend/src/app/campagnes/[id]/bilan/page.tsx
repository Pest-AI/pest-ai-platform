import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { campaignPeriod } from "@/lib/agriculture";
import { loadOrgContext } from "@/lib/org-context";
import { formatTonnes, rangeLabel } from "@/lib/yields";

import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Bilan de campagne" };

const num = (n: number | null | undefined, digits = 0) =>
  n == null
    ? "—"
    : n.toLocaleString("fr-FR", { maximumFractionDigits: digits });
const pct = (part: number, total: number) =>
  total ? `${Math.round((100 * part) / total)} %` : "—";

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-8 break-inside-avoid">
      <h2 className="border-b-2 border-forest pb-1.5 text-[17px] font-bold text-forest">
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Figure({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-xl bg-surface px-4 py-3 print:border print:border-line print:bg-white">
      <p className="text-[12.5px] text-muted">{label}</p>
      <p className="tabular mt-0.5 font-mono text-[22px] font-semibold">
        {value}
      </p>
      {hint ? <p className="text-[12px] text-muted">{hint}</p> : null}
    </div>
  );
}

/**
 * Bilan de campagne (lot 10) : le document remis à la coopérative en fin de saison.
 * Page autonome, mise en page pour l'impression (A4) ; « Enregistrer en PDF » du navigateur.
 */
export default async function CampaignReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const ctx = await loadOrgContext();
  const { data: r } = await ctx.api.GET("/api/v1/campaigns/{id}/report/", {
    params: { header: ctx.header, path: { id } },
  });
  if (!r) notFound();
  const it = r.itinerary;
  const generated = new Date(r.generated_at).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <main className="mx-auto max-w-[860px] px-6 py-8 text-ink print:max-w-none print:p-0 print:text-[12px]">
      <div className="mb-6 flex items-center justify-between print:hidden">
        <Link
          href={`/campagnes/${id}`}
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-brand-700 hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Campagne
        </Link>
        <PrintButton />
      </div>

      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="text-[13px] font-semibold text-muted">
            {r.organization.name}
          </p>
          <h1 className="mt-1 text-[28px] leading-tight font-bold">
            Bilan de campagne
          </h1>
          <p className="mt-1 text-[16px]">
            {r.campaign.name} · {r.campaign.season} {r.campaign.year} ·{" "}
            {campaignPeriod(r.campaign.start_date, r.campaign.end_date)}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[18px] font-bold">
            PEST <span className="text-gold-deep">AI</span>
          </p>
          <p className="text-[12.5px] text-muted">Établi le {generated}</p>
          {r.campaign.status !== "closed" ? (
            <p className="text-[12.5px] font-semibold text-warning">
              Campagne en cours : bilan provisoire
            </p>
          ) : null}
        </div>
      </header>

      <Section title="En bref">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Figure label="Producteurs suivis" value={num(r.scope.producers)} />
          <Figure label="Parcelles" value={num(r.scope.parcels)} />
          <Figure
            label="Surface cultivée"
            value={`${num(r.scope.area_ha, 2)} ha`}
          />
          <Figure label="Cycles de culture" value={num(r.scope.cycles)} />
        </div>
        {r.attention.length ? (
          <ul className="mt-4 list-disc space-y-1 pl-5 text-[14.5px]">
            {r.attention.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        ) : null}
      </Section>

      <Section title="Production">
        {r.crops.length === 0 ? (
          <p className="text-[14px] text-muted">
            Aucun cycle dans cette campagne.
          </p>
        ) : (
          <table className="w-full text-left text-[13.5px]">
            <thead className="text-[12.5px] text-muted">
              <tr className="border-b border-line">
                <th className="py-2 font-semibold">Culture</th>
                <th className="py-2 text-right font-semibold">Cycles</th>
                <th className="py-2 text-right font-semibold">Surface</th>
                <th className="py-2 text-right font-semibold">
                  Fourchette estimée
                </th>
                <th className="py-2 text-right font-semibold">Attendu</th>
                <th className="py-2 text-right font-semibold">Récolté</th>
                <th className="py-2 text-right font-semibold">
                  Rendement réel
                </th>
              </tr>
            </thead>
            <tbody className="tabular font-mono">
              {r.crops.map((c) => (
                <tr key={c.crop} className="border-b border-line">
                  <td className="py-2 font-sans font-semibold">{c.crop}</td>
                  <td className="py-2 text-right">
                    {c.cycles}
                    {c.abandoned ? (
                      <span className="text-muted">
                        {" "}
                        ({c.abandoned} abandonné{c.abandoned > 1 ? "s" : ""})
                      </span>
                    ) : null}
                  </td>
                  <td className="py-2 text-right">{num(c.area_ha, 2)} ha</td>
                  <td className="py-2 text-right">
                    {c.high_kg ? rangeLabel(c.low_kg, c.high_kg) : "—"}
                  </td>
                  <td className="py-2 text-right">
                    {c.expected_kg ? formatTonnes(c.expected_kg) : "—"}
                  </td>
                  <td className="py-2 text-right">
                    {c.harvested_kg ? formatTonnes(c.harvested_kg) : "—"}
                  </td>
                  <td className="py-2 text-right">
                    {c.real_yield_t_ha == null
                      ? "—"
                      : `${num(c.real_yield_t_ha, 2)} t/ha`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="mt-2 text-[12px] text-muted">
          Fourchette et attendu : estimation d&apos;après les rendements de
          référence validés par l&apos;équipe agronomique PEST AI et la surface
          ; remplacée par la production réelle une fois la récolte terminée.
          Rendement réel : cycles récoltés seulement.
        </p>
      </Section>

      <Section title="Itinéraires techniques">
        {it.steps_total === 0 ? (
          <p className="text-[14px] text-muted">
            Aucun itinéraire technique suivi dans cette campagne.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Figure
                label="Étapes faites à temps"
                value={pct(it.done_on_time, it.steps_total)}
                hint={`${it.done_on_time} sur ${it.steps_total}`}
              />
              <Figure label="Faites en retard" value={num(it.done_late)} />
              <Figure label="Pas faites" value={num(it.skipped)} />
              <Figure
                label="Étapes clés faites"
                value={pct(it.key_done, it.key_total)}
                hint={`${it.key_done} sur ${it.key_total}`}
              />
            </div>
            <p className="mt-3 text-[13.5px]">
              {it.cycles_with_itinerary} cycle
              {it.cycles_with_itinerary > 1 ? "s" : ""} suivi
              {it.cycles_with_itinerary > 1 ? "s" : ""} avec un itinéraire
              validé ; {it.late} étape{it.late > 1 ? "s" : ""} en retard au jour
              du bilan.
            </p>
            {it.cycles_key_late.length ? (
              <table className="mt-3 w-full text-left text-[13px]">
                <thead className="text-[12.5px] text-muted">
                  <tr className="border-b border-line">
                    <th className="py-1.5 font-semibold">Parcelle</th>
                    <th className="py-1.5 font-semibold">Producteur</th>
                    <th className="py-1.5 font-semibold">Culture</th>
                    <th className="py-1.5 text-right font-semibold">
                      Étapes clés en retard
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {it.cycles_key_late.map((c) => (
                    <tr
                      key={c.agroid + c.crop}
                      className="border-b border-line"
                    >
                      <td className="py-1.5">
                        <span className="font-mono">{c.agroid}</span>
                        {c.local_name ? (
                          <span className="text-muted"> · {c.local_name}</span>
                        ) : null}
                      </td>
                      <td className="py-1.5">{c.producer || "—"}</td>
                      <td className="py-1.5">{c.crop}</td>
                      <td className="tabular py-1.5 text-right font-mono">
                        {c.key_steps_late}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : null}
          </>
        )}
        <p className="mt-3 text-[13.5px]">
          Calendrier : {r.calendar.sowing_late} semis en retard,{" "}
          {r.calendar.sowing_outside} semis hors de la fenêtre conseillée,{" "}
          {r.calendar.harvest_overdue} récolte
          {r.calendar.harvest_overdue > 1 ? "s" : ""} en retard.
        </p>
      </Section>

      <Section title="Suivi terrain">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Figure label="Visites" value={num(r.field.visits)} />
          <Figure
            label="Observations"
            value={num(r.field.observations)}
            hint={`${r.field.severe_observations} graves`}
          />
          <Figure
            label="Demandes d'aide"
            value={num(r.field.help_requests)}
            hint={`${r.field.help_handled} traitées · ${r.field.help_voice} vocales`}
          />
          <Figure
            label="Diagnostics"
            value={num(r.health.diagnostics)}
            hint={`${r.health.answered} répondus`}
          />
        </div>
      </Section>

      <Section title="Santé des cultures">
        <p className="text-[14px]">
          {r.health.validated} diagnostic{r.health.validated > 1 ? "s" : ""}{" "}
          validé
          {r.health.validated > 1 ? "s" : ""} par l&apos;équipe agronomique
          {r.health.median_hours != null
            ? `, réponse en ${num(r.health.median_hours, 1)} h (médiane)`
            : ""}
          .
        </p>
        {r.health.problems.length ? (
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-[14px]">
            {r.health.problems.map((p) => (
              <li key={p.name}>
                {p.name} <span className="text-muted">({p.count} cas)</span>
              </li>
            ))}
          </ol>
        ) : null}
      </Section>

      <Section title="Avis de l'agronome référent">
        <div
          className="h-28 rounded-xl border border-dashed border-line-strong"
          aria-label="Espace pour l'avis de l'agronome"
        />
        <p className="mt-2 text-[12.5px] text-muted">Nom, date et signature</p>
      </Section>

      <footer className="mt-10 border-t border-line pt-3 text-[11.5px] text-muted">
        Bilan établi par PEST AI (Ecliptix SAS) à partir des données saisies par
        les agents terrain, les producteurs et l&apos;équipe agronomique dans
        PEST AI OS. Aucune valeur n&apos;est inventée : une donnée absente
        apparaît « — ».
      </footer>
    </main>
  );
}
