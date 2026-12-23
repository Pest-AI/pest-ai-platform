/**
 * Lot 43A : contexte des pages de l'espace programme (organisation porteuse).
 * Redirige vers l'accueil coopérative si l'organisation active ne porte pas de programmes.
 */
import "server-only";

import { redirect } from "next/navigation";

import { loadOrgContext } from "@/lib/org-context";
import { isCarrier, pickProgram } from "@/lib/programs";

export async function loadProgramContext(wanted?: string | null) {
  const ctx = await loadOrgContext();
  if (!isCarrier(ctx.org.organization_type)) redirect("/tableau-de-bord");
  const { data } = await ctx.api.GET("/api/v1/programs/", {
    params: { header: ctx.header },
  });
  const programs = data ?? [];
  const program = pickProgram(programs, wanted);
  return {
    ...ctx,
    programs,
    program,
    shell: {
      ...ctx.shell,
      workspace: { ...ctx.shell.workspace, roleLabel: ctx.typeLabel },
    },
  };
}
