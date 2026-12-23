import { AlertTriangle, Check, Download, Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { components } from "@/lib/api/schema";
import { LEVELS, showValue, STATUS_TONES } from "@/lib/monitoring";
import { ONG_NAV } from "@/lib/navigation";
import { loadProgramContext } from "@/lib/program-context";
import { formatDate } from "@/lib/spaces";
import { cn } from "@/lib/utils";

import { freezeReport, saveStep } from "../actions";

export const metadata: Metadata = { title: "Rapport bailleur" };

type Line = components["schemas"]["ReportLine"];

const UUID = /^[0-9a-f-]{36}$/;
const STEPS = ["Période", "Indicateurs", "Commentaires", "Aperçu et export"];
const FIELD =
  "mt-1 h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-[14px] focus:border-brand-600 focus:outline-none";
const AREA =
  "mt-1 w-full rounded-xl border border-line-strong bg-canvas px-3 py-2 text-[14px] focus:border-brand-600 focus:outline-none";
const SECTIONS = [
  {
    key: "context",
    label: "Contexte",
    hint: "Saison, pluies, prix, événements qui ont pesé sur la période.",
  },
  {
    key: "activities",
    label: "Activités menées",
    hint: "Formations, distributions, visites, appui aux coopératives.",
  },
  {
    key: "difficulties",
    label: "Difficultés",
    hint: "Ce qui a freiné, et pour quelles coopératives.",
  },
  {
    key: "next_steps",
    label: "Suite",
    hint: "Ce qui est prévu pour la période suivante.",
  },
] as const;

/** Le résultat d'une ligne : le total à date (cible sur le total) ou la valeur de la période. */
function result(l: Line) {
  const v = l.cumulative ? l.to_date : l.period_value;
  return showValue(v, l.unit);
}

function Preview({
  data,
  lines,
}: {
  data: components["schemas"]["ReportDetail"];
  lines: Line[];
}) {
  const provisional = lines.filter((l) => l.provisional);
  const texts = SECTIONS.filter((s) => data[s.key]);
  return (
    <div className="space-y-4">
      {provisional.length && data.status === "draft" ? (
        <div className="flex items-start gap-3 rounded-2xl border border-gold/50 bg-warning-bg px-5 py-4 text-[14px]">
          <AlertTriangle
            className="mt-0.5 size-[18px] shrink-0 text-gold-deep"
            aria-hidden
          />
          <span>
            <strong>Avant de figer</strong>
            <span className="block text-muted">
              {provisional.map((l) => l.code).join(", ")}{" "}
              {provisional.length > 1 ? "ne sont" : "n'est"} pas encore validé
              {provisional.length > 1 ? "s" : ""} : marqué « provisoire » dans
              le rapport. Un nouveau calcul ne change pas les chiffres d&apos;un
              rapport figé.
            </span>
          </span>
        </div>
      ) : null}
      <Card className="p-6 sm:p-8">
        <p className="text-[13px] font-bold text-forest">
          {data.organization_name} · {data.title}
        </p>
        <h2 className="mt-1 text-[24px]">{data.program_name}</h2>
        <p className="mt-1 text-[13.5px] text-muted">
          Période : {formatDate(data.period_start)} au{" "}
          {formatDate(data.period_end)}
          {data.donor ? ` · ${data.donor}` : ""}
          {data.status === "final" && data.frozen_at
            ? ` · rapport final, programme clôturé le ${formatDate(data.frozen_at)}`
            : data.frozen_at
              ? ` · figé le ${formatDate(data.frozen_at)}`
              : " · brouillon"}
        </p>
        <hr className="my-5 border-ink/80" />

        {data.summary ? (
          <section className="mb-6">
            <h3 className="text-[16px]">Résumé</h3>
            <p className="mt-1 text-[14.5px] whitespace-pre-line">
              {data.summary}
            </p>
          </section>
        ) : null}

        <section>
          <h3 className="text-[16px]">Indicateurs</h3>
          <div className="mt-2 overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[640px] text-left text-[13.5px]">
              <thead className="bg-surface text-[12.5px] text-muted">
                <tr>
                  <th className="px-3 py-2 font-semibold">Code</th>
                  <th className="px-3 py-2 font-semibold">Indicateur</th>
                  <th className="px-3 py-2 text-right font-semibold">Départ</th>
                  <th className="px-3 py-2 text-right font-semibold">Cible</th>
                  <th className="px-3 py-2 text-right font-semibold">
                    Résultat
                  </th>
                  <th className="px-3 py-2 text-right font-semibold">État</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l) => (
                  <tr
                    key={l.id}
                    className={cn(
                      "border-t border-line",
                      l.provisional && "bg-warning-bg",
                    )}
                  >
                    <td className="px-3 py-2 font-bold text-forest">
                      {l.code}
                    </td>
                    <td className="px-3 py-2">
                      {l.title} <span className="text-muted">({l.unit})</span>
                      {l.comment ? (
                        <span className="mt-0.5 block text-[12.5px] text-muted">
                          {l.comment}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2 text-right text-muted tabular-nums">
                      {showValue({ value: l.baseline, masked: false })}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {showValue({ value: l.target, masked: false })}
                    </td>
                    <td
                      className={cn(
                        "px-3 py-2 text-right font-bold tabular-nums",
                        l.provisional && "text-[#9a6b00]",
                      )}
                    >
                      {result(l)}
                      {l.provisional ? " provisoire" : ""}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Badge tone={STATUS_TONES[l.status] ?? "neutral"}>
                        {l.status_label}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[12.5px] text-muted">
            Cible sur le total du programme : le résultat additionne les
            périodes depuis le début ; sinon, c&apos;est la dernière valeur de
            la période.
          </p>
        </section>

        {texts.map((s) => (
          <section key={s.key} className="mt-6">
            <h3 className="text-[16px]">{s.label}</h3>
            <p className="mt-1 text-[14.5px] whitespace-pre-line">
              {data[s.key]}
            </p>
          </section>
        ))}

        <section className="mt-6">
          <h3 className="text-[16px]">Méthode et limites</h3>
          <p className="mt-1 text-[14px]">
            Indicateurs calculés à partir des données terrain enregistrées dans
            PEST AI ; indicateurs déclarés saisis par l&apos;organisation avec
            une pièce justificative et validés par une autre personne. Aucun
            nom, AgroID ni coordonnée ; un chiffre qui porte sur moins de 5
            personnes est masqué.
          </p>
        </section>
      </Card>
    </div>
  );
}

/** Lot 43D : assistant « Rapport au bailleur » en 4 étapes ; figé, il se consulte et s'exporte. */
export default async function ReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ reportId: string }>;
  searchParams: Promise<{
    programme?: string;
    etape?: string;
    erreur?: string;
  }>;
}) {
  const { reportId } = await params;
  const { programme, etape, erreur } = await searchParams;
  if (!UUID.test(reportId)) notFound();
  const ctx = await loadProgramContext(programme);
  if (!ctx.program) notFound();
  const { data } = await ctx.api.GET(
    "/api/v1/programs/{id}/reports/{report_pk}/",
    {
      params: {
        header: ctx.header,
        path: { id: ctx.program.id, report_pk: reportId },
      },
    },
  );
  if (!data) notFound();
  const draft = data.status === "draft";
  const editable = draft && data.can_manage;
  const step = editable ? Math.min(4, Math.max(1, Number(etape) || 1)) : 4;
  const base = `/programme/rapports/${data.id}?programme=${data.program_id}`;
  const excel = `/programme/rapports/${data.id}/excel?programme=${data.program_id}`;
  const pdf = `/programme/rapports/${data.id}/pdf?programme=${data.program_id}`;
  const included = new Set(data.included);
  const isFinal = data.kind === "final";

  const hidden = (s: number) => (
    <>
      <input type="hidden" name="program_id" value={data.program_id} />
      <input type="hidden" name="report_id" value={data.id} />
      <input type="hidden" name="step" value={s} />
    </>
  );
  const footer = (s: number) => (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
      {s > 1 ? (
        <Button type="submit" variant="ghost" name="next" value={s - 1}>
          Retour
        </Button>
      ) : (
        <Link
          href={`/programme/rapports?programme=${data.program_id}`}
          className="text-[14px] font-semibold text-muted hover:text-ink"
        >
          Rapports
        </Link>
      )}
      <Button type="submit" name="next" value={s + 1}>
        Continuer
      </Button>
    </div>
  );

  return (
    <AppShell
      nav={ONG_NAV}
      activeHref="/programme/rapports"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      spaceLabel="Espace programme"
      search={null}
      breadcrumbs={[ctx.org.name, "Rapports bailleurs", data.title]}
    >
      <PageHeader
        back={{
          href: `/programme/rapports?programme=${data.program_id}`,
          label: "Rapports bailleurs",
        }}
        context={`${data.program_name} · du ${formatDate(data.period_start)} au ${formatDate(data.period_end)}`}
        title={data.title}
        description={
          draft
            ? "Quatre étapes : période, indicateurs, commentaires, aperçu. Les chiffres sont figés à la date du rapport."
            : `Rapport figé le ${data.frozen_at ? formatDate(data.frozen_at) : "—"}${data.frozen_by_name ? ` par ${data.frozen_by_name}` : ""} : ses chiffres ne changent plus.`
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="secondary">
              <a href={excel}>
                <Download aria-hidden /> Excel
              </a>
            </Button>
            <Button asChild variant="gold">
              <a href={pdf}>
                <Download aria-hidden /> Télécharger le PDF
              </a>
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav
          aria-label="Étapes"
          className="min-w-0 lg:sticky lg:top-4 lg:self-start"
        >
          <ol className="flex gap-2 overflow-x-auto lg:flex-col">
            {STEPS.map((label, i) => {
              const n = i + 1;
              const done = n < step || !draft;
              const current = n === step && draft;
              const inner = (
                <>
                  <span
                    className={cn(
                      "grid size-7 shrink-0 place-items-center rounded-full text-[12px] font-bold",
                      current
                        ? "bg-forest text-white"
                        : done
                          ? "bg-brand-500 text-white"
                          : "bg-subtle text-muted",
                    )}
                  >
                    {done && !current ? (
                      <Check className="size-3.5" aria-hidden />
                    ) : (
                      n
                    )}
                  </span>
                  <span
                    className={cn(
                      "text-[14px] whitespace-nowrap",
                      current ? "font-bold" : "font-semibold text-muted",
                    )}
                  >
                    {label}
                  </span>
                </>
              );
              return (
                <li key={label}>
                  {editable ? (
                    <Link
                      href={`${base}&etape=${n}`}
                      aria-current={current ? "step" : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-2xl px-3 py-2.5",
                        current ? "bg-canvas shadow-card" : "hover:bg-surface",
                      )}
                    >
                      {inner}
                    </Link>
                  ) : (
                    <span className="flex items-center gap-3 rounded-2xl px-3 py-2.5">
                      {inner}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="min-w-0">
          {erreur ? (
            <p
              role="alert"
              className="mb-4 rounded-xl bg-danger-bg px-4 py-3 text-[14px] text-danger"
            >
              {erreur}
            </p>
          ) : null}

          {step === 1 ? (
            <form action={saveStep}>
              {hidden(1)}
              <Card className="p-5 sm:p-7">
                <p className="text-[13px] font-semibold text-muted">
                  Étape 1 sur 4
                </p>
                <h2 className="mt-1 text-[20px]">Période et destinataire</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <label className="block sm:col-span-2">
                    <span className="text-[13px] font-semibold">Titre</span>
                    <input
                      name="title"
                      required
                      maxLength={200}
                      defaultValue={data.title}
                      className={FIELD}
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="text-[13px] font-semibold">
                      Bailleur{" "}
                      <span className="font-normal text-muted">
                        (facultatif)
                      </span>
                    </span>
                    <input
                      name="donor"
                      maxLength={200}
                      defaultValue={data.donor}
                      className={FIELD}
                    />
                  </label>
                  {isFinal ? (
                    <p className="text-[14px] text-muted sm:col-span-2">
                      Rapport final : du début du programme (
                      {formatDate(data.period_start)}) à sa clôture. PEST AI le
                      fige en clôturant le programme.
                      <input type="hidden" name="final" value="1" />
                    </p>
                  ) : (
                    <>
                      <label className="block">
                        <span className="text-[13px] font-semibold">Début</span>
                        <input
                          name="period_start"
                          type="date"
                          required
                          defaultValue={data.period_start}
                          className={FIELD}
                        />
                      </label>
                      <label className="block">
                        <span className="text-[13px] font-semibold">Fin</span>
                        <input
                          name="period_end"
                          type="date"
                          required
                          defaultValue={data.period_end}
                          className={FIELD}
                        />
                      </label>
                    </>
                  )}
                </div>
                {footer(1)}
              </Card>
            </form>
          ) : null}

          {step === 2 ? (
            <form action={saveStep}>
              {hidden(2)}
              <Card className="p-5 sm:p-7">
                <p className="text-[13px] font-semibold text-muted">
                  Étape 2 sur 4
                </p>
                <h2 className="mt-1 text-[20px]">Indicateurs du rapport</h2>
                <p className="mt-1 text-[14px] text-muted">
                  Tous sont retenus par défaut. Les chiffres sont ceux de la
                  période, agrégés et masqués sous 5 personnes.
                </p>
                {LEVELS.map((level) => {
                  const rows = data.choices.filter(
                    (l) => l.level === level.key,
                  );
                  if (!rows.length) return null;
                  return (
                    <fieldset key={level.key} className="mt-5">
                      <legend className="text-[13px] font-bold text-forest">
                        {level.label}
                      </legend>
                      <div className="mt-2 divide-y divide-line rounded-2xl border border-line">
                        {rows.map((l) => (
                          <label
                            key={l.id}
                            className="flex cursor-pointer flex-wrap items-center gap-3 px-4 py-3 hover:bg-surface"
                          >
                            <input
                              type="checkbox"
                              name="included"
                              value={l.id}
                              defaultChecked={included.has(l.id)}
                              className="size-4 accent-forest"
                            />
                            <span className="w-10 font-bold text-forest">
                              {l.code}
                            </span>
                            <span className="min-w-0 flex-1 text-[14px] font-semibold">
                              {l.title}{" "}
                              <span className="font-normal text-muted">
                                ({l.unit})
                              </span>
                            </span>
                            <span className="text-[13.5px] font-bold tabular-nums">
                              {result(l)}
                              {l.provisional ? (
                                <span className="font-normal text-[#9a6b00]">
                                  {" "}
                                  provisoire
                                </span>
                              ) : null}
                            </span>
                            <Badge tone={STATUS_TONES[l.status] ?? "neutral"}>
                              {l.status_label}
                            </Badge>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  );
                })}
                {footer(2)}
              </Card>
            </form>
          ) : null}

          {step === 3 ? (
            <form action={saveStep}>
              {hidden(3)}
              <Card className="p-5 sm:p-7">
                <p className="text-[13px] font-semibold text-muted">
                  Étape 3 sur 4
                </p>
                <h2 className="mt-1 text-[20px]">Commentaires</h2>
                <label className="mt-4 block">
                  <span className="text-[13px] font-semibold">Résumé</span>
                  <span className="block text-[12.5px] text-muted">
                    Ce que le bailleur doit retenir en quelques lignes.
                  </span>
                  <textarea
                    name="summary"
                    rows={4}
                    maxLength={10000}
                    defaultValue={data.summary}
                    className={AREA}
                  />
                </label>
                <h3 className="mt-6 text-[15px]">Par indicateur</h3>
                <p className="text-[12.5px] text-muted">
                  Facultatif : expliquer un écart, une valeur masquée ou
                  provisoire.
                </p>
                <div className="mt-2 space-y-3">
                  {data.lines.map((l) => (
                    <label key={l.id} className="block">
                      <span className="text-[13px] font-semibold">
                        {l.code} · {l.title}{" "}
                        <span className="font-normal text-muted">
                          ({result(l)}, {l.status_label.toLowerCase()})
                        </span>
                      </span>
                      <textarea
                        name={`comment_${l.id}`}
                        rows={2}
                        maxLength={2000}
                        defaultValue={l.comment}
                        className={AREA}
                      />
                    </label>
                  ))}
                </div>
                <h3 className="mt-6 text-[15px]">Rubriques libres</h3>
                <p className="text-[12.5px] text-muted">
                  Facultatives : une rubrique vide n&apos;apparaît pas dans le
                  rapport.
                </p>
                <div className="mt-2 space-y-3">
                  {SECTIONS.map((s) => (
                    <label key={s.key} className="block">
                      <span className="text-[13px] font-semibold">
                        {s.label}
                      </span>
                      <span className="block text-[12.5px] text-muted">
                        {s.hint}
                      </span>
                      <textarea
                        name={s.key}
                        rows={3}
                        maxLength={10000}
                        defaultValue={data[s.key]}
                        className={AREA}
                      />
                    </label>
                  ))}
                </div>
                {footer(3)}
              </Card>
            </form>
          ) : null}

          {step === 4 ? (
            <>
              <Preview data={data} lines={data.lines} />
              {editable && isFinal ? (
                <p className="mt-6 border-t border-line pt-5 text-[14px] text-muted">
                  Ce rapport final sera figé par PEST AI au moment de clôturer
                  le programme ; vous pouvez le compléter jusque-là.
                </p>
              ) : null}
              {editable && !isFinal ? (
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
                  <Link
                    href={`${base}&etape=3`}
                    className="text-[14px] font-semibold text-muted hover:text-ink"
                  >
                    Retour
                  </Link>
                  <form
                    action={freezeReport}
                    className="flex flex-wrap items-center gap-3"
                  >
                    <input
                      type="hidden"
                      name="program_id"
                      value={data.program_id}
                    />
                    <input type="hidden" name="report_id" value={data.id} />
                    <span className="text-[13px] text-muted">
                      Une fois figé, le rapport ne se modifie plus.
                    </span>
                    <Button type="submit">
                      <Lock aria-hidden /> Figer le rapport
                    </Button>
                  </form>
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </AppShell>
  );
}
