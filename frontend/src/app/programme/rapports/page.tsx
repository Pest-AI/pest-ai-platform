import { FileSpreadsheet, Lock, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { AppShell, PageHeader } from "@/components/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ONG_NAV } from "@/lib/navigation";
import { loadProgramContext } from "@/lib/program-context";
import { formatDate } from "@/lib/spaces";

import { ProgramPicker } from "../program-picker";
import { createFinalReport, createReport } from "./actions";

export const metadata: Metadata = { title: "Rapports bailleurs" };

const FIELD =
  "mt-1 h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-[14px] focus:border-brand-600 focus:outline-none";

/** Lot 43D : rapports au bailleur du programme (brouillons et rapports figés). */
export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ programme?: string; erreur?: string }>;
}) {
  const { programme, erreur } = await searchParams;
  const ctx = await loadProgramContext(programme);
  const { program, programs } = ctx;
  const res = program
    ? await ctx.api.GET("/api/v1/programs/{id}/reports/", {
        params: { header: ctx.header, path: { id: program.id } },
      })
    : null;
  const data = res?.data ?? null;
  const q = program ? `?programme=${program.id}` : "";

  return (
    <AppShell
      nav={ONG_NAV}
      activeHref="/programme/rapports"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      spaceLabel="Espace programme"
      search={null}
      breadcrumbs={[ctx.org.name, "Rapports bailleurs"]}
    >
      <PageHeader
        context={program ? `${program.name} · ${ctx.org.name}` : ctx.org.name}
        title="Rapports bailleurs"
        description="Préparez le rapport en quatre étapes, puis figez-le : ses chiffres ne changent plus."
        actions={
          programs.length > 1 && program ? (
            <ProgramPicker
              programs={programs}
              current={program.id}
              base="/programme/rapports"
            />
          ) : undefined
        }
      />

      {data?.closed ? (
        <p className="mb-4 rounded-2xl border border-line-strong bg-canvas px-5 py-4 text-[14px]">
          <strong>Programme clôturé</strong>
          {data.closed_at ? ` le ${formatDate(data.closed_at)}` : ""} : les
          rapports restent consultables et téléchargeables, plus rien ne se
          modifie.
        </p>
      ) : null}
      {!program || !data ? (
        <Card className="p-6 text-[14px] text-muted">
          Votre organisation ne porte encore aucun programme.
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <Card className="p-0">
            {data.reports.length ? (
              <ul className="divide-y divide-line">
                {data.reports.map((r) => (
                  <li key={r.id}>
                    <Link
                      href={`/programme/rapports/${r.id}?programme=${program.id}&etape=${r.status === "draft" ? 1 : 4}`}
                      className="flex flex-wrap items-center gap-4 px-5 py-4 hover:bg-surface"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-forest">
                        {r.status === "draft" ? (
                          <FileSpreadsheet className="size-5" aria-hidden />
                        ) : (
                          <Lock className="size-5" aria-hidden />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold">{r.title}</span>
                        <span className="block text-[13px] text-muted">
                          Du {formatDate(r.period_start)} au{" "}
                          {formatDate(r.period_end)}
                          {r.donor ? ` · ${r.donor}` : ""}
                        </span>
                      </span>
                      <span className="text-right">
                        <Badge
                          tone={r.status === "draft" ? "warning" : "success"}
                        >
                          {r.status === "draft" ? "Brouillon" : "Figé"}
                        </Badge>
                        {r.frozen_at ? (
                          <span className="mt-1 block text-[12px] text-muted">
                            le {formatDate(r.frozen_at)}
                            {r.frozen_by_name ? ` par ${r.frozen_by_name}` : ""}
                          </span>
                        ) : null}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-10 text-center text-[14px] text-muted">
                Aucun rapport pour l&apos;instant.
              </p>
            )}
          </Card>

          <aside className="min-w-0">
            <Card className="p-5">
              <h2 className="flex items-center gap-2 text-[16px]">
                <Plus className="size-4" aria-hidden /> Nouveau rapport
              </h2>
              {data.can_create ? (
                <form action={createReport} className="mt-3 space-y-3">
                  <input type="hidden" name="program_id" value={program.id} />
                  <label className="block">
                    <span className="text-[13px] font-semibold">Titre</span>
                    <input
                      name="title"
                      required
                      maxLength={200}
                      placeholder="Rapport semestriel n°1"
                      className={FIELD}
                    />
                  </label>
                  <label className="block">
                    <span className="text-[13px] font-semibold">
                      Bailleur{" "}
                      <span className="font-normal text-muted">
                        (facultatif)
                      </span>
                    </span>
                    <input name="donor" maxLength={200} className={FIELD} />
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <span className="text-[13px] font-semibold">Début</span>
                      <input
                        name="period_start"
                        type="date"
                        required
                        min={data.program_start}
                        max={data.program_end ?? undefined}
                        className={FIELD}
                      />
                    </label>
                    <label className="block">
                      <span className="text-[13px] font-semibold">Fin</span>
                      <input
                        name="period_end"
                        type="date"
                        required
                        min={data.program_start}
                        max={data.program_end ?? undefined}
                        className={FIELD}
                      />
                    </label>
                  </div>
                  {erreur ? (
                    <p
                      role="alert"
                      className="rounded-xl bg-danger-bg px-3 py-2 text-[13.5px] text-danger"
                    >
                      {erreur}
                    </p>
                  ) : null}
                  <Button type="submit">Préparer le rapport</Button>
                </form>
              ) : (
                <p className="mt-2 text-[14px] text-muted">
                  {data.can_manage
                    ? "Le suivi du programme doit d'abord être démarré par PEST AI."
                    : "Votre rôle ne permet pas de préparer un rapport."}
                </p>
              )}
            </Card>
            {data.can_create_final ? (
              <Card className="mt-4 p-5">
                <h2 className="text-[16px]">Rapport final</h2>
                <p className="mt-1 text-[13.5px] text-muted">
                  Du début du programme à sa clôture : préparez le bilan et les
                  commentaires ; PEST AI le fige en clôturant le programme.
                </p>
                <form
                  action={createFinalReport}
                  className="mt-3 flex flex-wrap gap-2"
                >
                  <input type="hidden" name="program_id" value={program.id} />
                  <input
                    name="title"
                    maxLength={200}
                    defaultValue="Rapport final"
                    aria-label="Titre du rapport final"
                    className={`${FIELD} mt-0 flex-1`}
                  />
                  <Button type="submit" variant="secondary">
                    Préparer
                  </Button>
                </form>
              </Card>
            ) : null}
            <p className="mt-3 px-1 text-[13px] text-muted">
              Les chiffres d&apos;un rapport sont agrégés et masqués sous 5
              personnes ; aucun nom, AgroID ni coordonnée.{" "}
              <Link
                href={`/programme/cadre${q}`}
                className="font-semibold text-forest hover:underline"
              >
                Voir le cadre de résultats
              </Link>
            </p>
          </aside>
        </div>
      )}
    </AppShell>
  );
}
