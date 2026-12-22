import {
  CircleAlert,
  ExternalLink,
  Sprout,
  UserRoundCheck,
} from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { PageHeader } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { cn } from "@/lib/utils";
import { cropColor, dayLabel } from "@/lib/workplan";

import { AssignCropForm } from "./assign-crop-form";

type Board = components["schemas"]["CropBoard"];
type Person = { first_name: string; last_name: string } | null | undefined;

const name = (p: Person) => (p ? `${p.first_name} ${p.last_name}`.trim() : "");
const short = (d: string) => dayLabel(d, { day: "numeric", month: "short" });

/** Où vivent les pages : espace agronome ou console (lot 41). */
export type CropsBases = { crops: string; tasks: string };
export const AGRONOMY_BASES: CropsBases = {
  crops: "/agronome/cultures",
  tasks: "/agronome/programme",
};
export const CONSOLE_BASES: CropsBases = {
  crops: "/admin/programme/cultures",
  tasks: "/admin/programme",
};

function Progress({
  done,
  total,
  late,
}: {
  done: number;
  total: number;
  late: number;
}) {
  return (
    <div>
      <div className="flex items-center justify-between text-[12.5px] text-muted">
        <span>
          {done} sur {total} volets rendus
        </span>
        {late ? (
          <span className="font-semibold text-danger">{late} en retard</span>
        ) : null}
      </div>
      <div
        className="mt-1.5 h-2 overflow-hidden rounded-full bg-subtle"
        aria-hidden
      >
        <div
          className="h-full rounded-full bg-forest"
          style={{ width: `${(done / Math.max(total, 1)) * 100}%` }}
        />
      </div>
    </div>
  );
}

/**
 * Lot 41 : les cultures confiées. La console et les agronomes principaux voient toutes les
 * cultures et les confient ; un agronome voit celles dont il est responsable ou relecteur.
 */
export async function CropsContent({
  bases,
  noAccess,
}: {
  bases: CropsBases;
  noAccess: string;
}) {
  const api = await getApi();
  const { data, response } = await api.GET("/api/v1/agronomy/crops/");
  if (response.status === 403) redirect(noAccess);
  if (!data) throw new Error("Cultures indisponibles");
  const manager = data.can_assign;

  return (
    <>
      <PageHeader
        context="Programme"
        title={manager ? "Cultures confiées" : "Mes cultures"}
        description={
          manager
            ? "Confiez une culture à un responsable : tout son référentiel lui revient (variétés, maladies et ravageurs, produits homologués, sol, itinéraire, calendrier, rendement, campagne type), avec des échéances. Un relecteur relit l'ensemble à la fin."
            : "Les cultures dont vous êtes responsable ou relecteur, volet par volet. Vos échéances sont aussi dans votre agenda."
        }
      />
      {data.crops.length === 0 ? (
        <Card className="flex flex-col items-center px-6 py-14 text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-brand-50 text-forest">
            <Sprout className="size-7" aria-hidden />
          </span>
          <p className="mt-4 font-display text-[17px] font-bold">
            Aucune culture ne vous est confiée
          </p>
          <p className="mt-1 max-w-md text-[14px] text-muted">
            Quand la console ou un agronome principal vous confie une culture,
            elle apparaît ici avec ses échéances.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.crops.map((row) => (
            <CropCard
              key={row.crop.code}
              row={row}
              bases={bases}
              manager={manager}
            />
          ))}
        </div>
      )}
    </>
  );
}

function CropCard({
  row,
  bases,
  manager,
}: {
  row: Board;
  bases: CropsBases;
  manager: boolean;
}) {
  const a = row.assignment;
  const color = cropColor(row.crop.code);
  return (
    <Card className="flex flex-col rounded-2xl p-5">
      <div className="flex items-start justify-between gap-3">
        <Link
          href={`${bases.crops}/${row.crop.code}`}
          className="flex items-center gap-2.5 hover:text-forest"
        >
          <span className={cn("size-3.5 rounded", color.dot)} aria-hidden />
          <span className="font-display text-[18px] font-bold">
            {row.crop.name_fr}
          </span>
        </Link>
        {row.next_due ? (
          <span className="text-[12.5px] whitespace-nowrap text-muted">
            Prochaine échéance {short(row.next_due)}
          </span>
        ) : null}
      </div>
      {a ? (
        <dl className="mt-3 grid grid-cols-[90px_minmax(0,1fr)] gap-y-1 text-[13.5px]">
          <dt className="text-muted">Responsable</dt>
          <dd className="font-semibold">{name(a.owner)}</dd>
          <dt className="text-muted">Relecteur</dt>
          <dd>
            {a.reviewer ? (
              name(a.reviewer)
            ) : (
              <span className="text-muted">Aucun</span>
            )}
          </dd>
        </dl>
      ) : (
        <p className="mt-3 text-[13.5px] text-muted">Pas encore confiée.</p>
      )}
      <div className="mt-4">
        <Progress done={row.done} total={row.total} late={row.late} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
        <Button asChild size="sm" variant="secondary">
          <Link href={`${bases.crops}/${row.crop.code}`}>Voir les volets</Link>
        </Button>
        {manager ? (
          <Button asChild size="sm" variant={a ? "ghost" : "primary"}>
            <Link href={`${bases.crops}/${row.crop.code}/confier`}>
              {a ? "Confier à quelqu'un d'autre" : "Confier"}
            </Link>
          </Button>
        ) : null}
      </div>
    </Card>
  );
}

const STATUS: Record<
  string,
  { label: string; tone: "success" | "warning" | "danger" | "neutral" }
> = {
  todo: { label: "À faire", tone: "neutral" },
  in_progress: { label: "En cours", tone: "warning" },
  done: { label: "Rendu", tone: "success" },
};

/** Une culture : ses volets, leur échéance, la personne et ce que contient déjà le référentiel. */
export async function CropDetailContent({
  bases,
  code,
  noAccess,
}: {
  bases: CropsBases;
  code: string;
  noAccess: string;
}) {
  const api = await getApi();
  const [{ data: row, response }, { data: context }] = await Promise.all([
    api.GET("/api/v1/agronomy/crops/{code}/", { params: { path: { code } } }),
    api.GET("/api/v1/agronomy/crops/", { params: { query: { mine: true } } }),
  ]);
  if (response.status === 403) redirect(noAccess);
  if (response.status === 404 || !row) notFound();
  const manager = context?.can_assign ?? false;
  const a = row.assignment;

  return (
    <>
      <PageHeader
        back={{
          href: bases.crops,
          label: manager ? "Cultures confiées" : "Mes cultures",
        }}
        context="Culture confiée"
        title={row.crop.name_fr}
        description={
          a
            ? `Responsable : ${name(a.owner)}${a.reviewer ? ` · relecteur : ${name(a.reviewer)}` : ""} · début le ${short(a.start_on)}`
            : "Pas encore confiée : les volets ci-dessous n'ont pas de responsable."
        }
        actions={
          manager ? (
            <Button asChild variant={a ? "secondary" : "gold"}>
              <Link href={`${bases.crops}/${row.crop.code}/confier`}>
                <UserRoundCheck aria-hidden />
                {a ? "Confier à quelqu'un d'autre" : "Confier la culture"}
              </Link>
            </Button>
          ) : null
        }
      />
      <Card className="mb-5 rounded-2xl p-5">
        <Progress done={row.done} total={row.total} late={row.late} />
      </Card>
      <Card className="divide-y divide-line rounded-2xl">
        {row.volets.map((v) => {
          const t = v.task;
          const s = t ? STATUS[t.status] : null;
          return (
            <div
              key={v.kind}
              className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{v.label}</p>
                <p className="mt-0.5 text-[13px] text-muted">
                  {v.content
                    ? `${v.content.validated} ${v.content.validated > 1 ? "validés" : "validé"}` +
                      (v.content.to_validate
                        ? ` · ${v.content.to_validate} à valider`
                        : "")
                    : v.kind === "review"
                      ? "Relire tout le référentiel de la culture"
                      : v.kind === "reference_campaign"
                        ? "Campagne de référence de la saison"
                        : ""}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[13px] sm:w-[360px] sm:justify-end">
                {t ? (
                  <>
                    {t.late ? (
                      <StatusPill tone="danger">
                        <CircleAlert className="size-3.5" aria-hidden /> En
                        retard
                      </StatusPill>
                    ) : s ? (
                      <StatusPill tone={s.tone}>{s.label}</StatusPill>
                    ) : null}
                    <span className="text-muted">
                      {short(t.start_on)} au {short(t.due_on)} ·{" "}
                      {name(t.assignee)}
                    </span>
                  </>
                ) : (
                  <span className="text-muted">Pas de tâche</span>
                )}
              </div>
              <div className="flex gap-2 sm:w-[230px] sm:justify-end">
                {v.link ? (
                  <Button asChild size="sm" variant="secondary">
                    <Link href={v.link}>
                      <ExternalLink aria-hidden />
                      Référentiel
                    </Link>
                  </Button>
                ) : null}
                {t ? (
                  <Button asChild size="sm" variant="ghost">
                    <Link href={`${bases.tasks}/${t.id}`}>Tâche</Link>
                  </Button>
                ) : null}
              </div>
            </div>
          );
        })}
      </Card>
    </>
  );
}

/** Page « Confier la culture » : responsable, relecteur, date de début, aperçu des échéances. */
export async function AssignCropContent({
  bases,
  code,
  noAccess,
}: {
  bases: CropsBases;
  code: string;
  noAccess: string;
}) {
  const api = await getApi();
  const [{ data: row, response }, { data: context }, { data: free }] =
    await Promise.all([
      api.GET("/api/v1/agronomy/crops/{code}/", { params: { path: { code } } }),
      api.GET("/api/v1/agronomy/tasks/context/"),
      api.GET("/api/v1/agronomy/crops/{code}/availability/", {
        params: { path: { code } },
      }),
    ]);
  if (response.status === 403 || !context?.can_manage) redirect(noAccess);
  if (response.status === 404 || !row) notFound();
  // Lot 41 : chacun avec son premier jour libre (début automatique de la culture).
  const people = (free ?? []).map((t) => ({
    id: t.person.id,
    name: name(t.person),
    principal: t.is_principal,
    freeFrom: t.free_from,
    busyUntil: t.busy_until,
    busyWith: t.busy_with,
  }));
  // Échéances relatives : un aperçu calculé par l'API pour une date de référence.
  const reference = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Dakar",
  }).format(new Date());
  const first = people[0];
  const preview = first
    ? await api.POST("/api/v1/agronomy/crops/{code}/assign/", {
        params: { path: { code } },
        body: {
          owner: first.id,
          reviewer: people[1]?.id ?? null,
          start_on: reference,
          dry_run: true,
        },
      })
    : null;

  return (
    <>
      <PageHeader
        back={{
          href: `${bases.crops}/${row.crop.code}`,
          label: row.crop.name_fr,
        }}
        context="Confier une culture"
        title={`Confier : ${row.crop.name_fr}`}
        description="Le responsable reçoit tout le référentiel de la culture, volet par volet, avec des échéances. Les tâches encore ouvertes sur cette culture passent aux nouvelles personnes ; un volet déjà rendu n'est pas refait."
      />
      <AssignCropForm
        code={row.crop.code}
        crop={row.crop.name_fr}
        people={people}
        current={
          row.assignment
            ? {
                owner: row.assignment.owner.id,
                reviewer: row.assignment.reviewer?.id ?? "",
              }
            : null
        }
        reference={reference}
        schedule={preview?.data?.schedule ?? []}
        detailHref={`${bases.crops}/${row.crop.code}`}
        cropsBase={bases.crops}
      />
    </>
  );
}
