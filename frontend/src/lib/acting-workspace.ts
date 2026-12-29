import "server-only";

import { currentWorkspace } from "@/lib/api/client";

const ORG_WORKSPACE = /^org:[0-9a-f-]{36}$/;

/**
 * Lot 46, ADR-0011 : espace dans lequel une action de formulaire s'exécute.
 *
 * La console PEST AI corrige une fiche dans l'espace de l'organisation qui l'a enregistrée :
 * le formulaire porte alors un champ caché `workspace` (« org:<uuid> »). Ce n'est jamais une
 * preuve : l'API vérifie le rôle plateforme et n'ouvre que les vues prévues. Sans ce champ,
 * c'est l'espace courant de l'utilisateur.
 */
export async function actingWorkspace(
  form: FormData,
): Promise<{ workspace: string; console: boolean } | null> {
  const requested = String(form.get("workspace") ?? "");
  if (ORG_WORKSPACE.test(requested)) return { workspace: requested, console: true };
  const workspace = await currentWorkspace();
  return workspace ? { workspace, console: false } : null;
}
