import { CalendarRange, ListChecks, MapPin } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { components } from "@/lib/api/schema";
import { monitoringStatus } from "@/lib/monitoring";
import { formatDate } from "@/lib/spaces";

import { EnrolDialog, NewProgramDialog } from "./program-dialogs";
import { closeProgram, withdrawCooperative } from "./program-actions";

type Program = components["schemas"]["Program"];

/** Organisations qui portent un programme (ONG, bailleur, institution). */
export const CARRIER_TYPES = ["ngo", "institution", "public_agency", "company"];

const SHARING = {
  aggregated: { label: "Agrégé", tone: "neutral" },
  detailed: { label: "Détail autorisé", tone: "success" },
} as const;

function period(p: Program) {
  return p.end_date
    ? `Du ${formatDate(p.start_date)} au ${formatDate(p.end_date)}`
    : `Depuis le ${formatDate(p.start_date)}`;
}

/**
 * Onglet « Programmes » de la fiche d'une organisation (lot 28A).
 * Porteuse : ses programmes, création, inscription et retrait des coopératives, clôture.
 * Coopérative : les programmes auxquels elle participe (lecture seule).
 */
export function ProgramsTab({
  organizationId,
  organization,
  carrier,
  open,
  programs,
  cooperatives,
  base,
}: {
  organizationId: string;
  organization: string;
  carrier: boolean;
  open: boolean;
  programs: Program[];
  cooperatives: { id: string; name: string }[];
  /** Lot 35 : adresse de l'onglet, terminée par « & », pour ouvrir les formulaires en page. */
  base: string;
}) {
  const own = carrier
    ? programs.filter((p) => p.organization === organizationId)
    : programs;
  return (
    <div className="mt-4 space-y-3">
      {carrier ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[14px] text-muted">
            {organization} ne verra que des chiffres agrégés des coopératives
            inscrites. Un chiffre qui porte sur moins de 5 personnes est masqué.
          </p>
          {open ? (
            <NewProgramDialog
              organizationId={organizationId}
              organization={organization}
              href={`${base}formulaire=programme`}
            />
          ) : null}
        </div>
      ) : null}
      {own.length === 0 ? (
        <Card className="px-6 py-12 text-center text-[14px] text-muted">
          {carrier
            ? "Aucun programme pour cette organisation."
            : "Cette organisation ne participe à aucun programme."}
        </Card>
      ) : (
        own.map((p) => {
          const closed = p.status === "closed";
          const enrolled = new Set(p.participants.map((x) => x.organization));
          const choices = cooperatives.filter((c) => !enrolled.has(c.id));
          return (
            <Card key={p.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <h2 className="text-[17px]">{p.name}</h2>
                  <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13.5px] text-muted">
                    {!carrier ? (
                      <span>Porté par {p.organization_name}</span>
                    ) : null}
                    {p.zone ? (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="size-3.5" aria-hidden />
                        {p.zone}
                      </span>
                    ) : null}
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarRange className="size-3.5" aria-hidden />
                      {period(p)}
                    </span>
                  </p>
                  {p.description ? (
                    <p className="text-[14px]">{p.description}</p>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={monitoringStatus(p).tone}>
                    {monitoringStatus(p).label}
                  </Badge>
                  {carrier ? (
                    <Button asChild variant="secondary" size="sm">
                      <Link
                        href={`/admin/organisations/${organizationId}/programmes/${p.id}`}
                      >
                        <ListChecks aria-hidden /> Cadre de résultats
                      </Link>
                    </Button>
                  ) : null}
                </div>
              </div>

              <div className="mt-4 rounded-2xl bg-surface p-3">
                <p className="px-1 pb-2 text-[13px] font-semibold text-muted">
                  {p.participants.length} coopérative
                  {p.participants.length > 1 ? "s" : ""} inscrite
                  {p.participants.length > 1 ? "s" : ""}
                </p>
                {p.participants.length ? (
                  <ul className="space-y-1.5">
                    {p.participants.map((x) => {
                      const sharing =
                        SHARING[x.data_sharing_level as keyof typeof SHARING] ??
                        SHARING.aggregated;
                      return (
                        <li
                          key={x.id}
                          className="flex flex-wrap items-center gap-3 rounded-xl bg-canvas px-3 py-2.5"
                        >
                          <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">
                            {x.organization_name}
                          </span>
                          <span className="text-[12.5px] text-muted">
                            Depuis le {formatDate(x.joined_on)}
                          </span>
                          <Badge tone={sharing.tone}>{sharing.label}</Badge>
                          {carrier && !closed && open ? (
                            <form action={withdrawCooperative}>
                              <input
                                type="hidden"
                                name="organization_id"
                                value={organizationId}
                              />
                              <input
                                type="hidden"
                                name="program_id"
                                value={p.id}
                              />
                              <input
                                type="hidden"
                                name="participation_id"
                                value={x.id}
                              />
                              <Button type="submit" variant="ghost" size="sm">
                                Retirer
                              </Button>
                            </form>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="px-1 pb-1 text-[14px] text-muted">
                    Aucune coopérative inscrite pour l&apos;instant.
                  </p>
                )}
              </div>

              {carrier && !closed && open ? (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <EnrolDialog
                    organizationId={organizationId}
                    programId={p.id}
                    program={p.name}
                    cooperatives={choices}
                    href={`${base}formulaire=inscrire-${p.id}`}
                  />
                  <form action={closeProgram}>
                    <input
                      type="hidden"
                      name="organization_id"
                      value={organizationId}
                    />
                    <input type="hidden" name="program_id" value={p.id} />
                    <Button type="submit" variant="ghost" size="sm">
                      Clôturer le programme
                    </Button>
                  </form>
                </div>
              ) : null}
            </Card>
          );
        })
      )}
    </div>
  );
}
