"use server";

/**
 * Appareils de terrain (lot 15) : un téléphone perdu ou volé est bloqué depuis la console.
 * L'API revérifie le rôle plateforme à chaque appel.
 */
import { revalidatePath } from "next/cache";

import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";

export type DeviceActionState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "done"; message: string };

const UUID = /^[0-9a-f-]{36}$/;

export async function deviceAction(
  _prev: DeviceActionState,
  form: FormData,
): Promise<DeviceActionState> {
  const id = String(form.get("device_id") ?? "");
  const op = String(form.get("op") ?? "");
  if (!UUID.test(id)) return { status: "error", message: "Appareil inconnu." };
  const api = await getApi();
  const path = { params: { path: { id } } };

  if (op === "revoke") {
    const reason = form.get("reason") === "revoked" ? "revoked" : "lost";
    const closeSessions = form.get("close_sessions") === "on";
    const { data, error, response } = await api.POST(
      "/api/v1/platform/devices/{id}/revoke/",
      { ...path, body: { reason, close_sessions: closeSessions } },
    );
    if (!response.ok)
      return { status: "error", message: apiErrorMessage(error) };
    revalidatePath("/admin/appareils");
    const closed = data?.sessions_closed ?? 0;
    return {
      status: "done",
      message:
        `Appareil bloqué. À sa prochaine connexion, l'app efface les données du compte gardées sur le téléphone.` +
        (closeSessions
          ? ` ${closed} session${closed > 1 ? "s" : ""} fermée${closed > 1 ? "s" : ""}.`
          : ""),
    };
  }
  if (op === "reactivate") {
    const { error, response } = await api.POST(
      "/api/v1/platform/devices/{id}/reactivate/",
      path,
    );
    if (!response.ok)
      return { status: "error", message: apiErrorMessage(error) };
    revalidatePath("/admin/appareils");
    return { status: "done", message: "Appareil réactivé." };
  }
  if (op === "close_sessions") {
    const { data, error, response } = await api.POST(
      "/api/v1/platform/devices/{id}/close-sessions/",
      path,
    );
    if (!response.ok)
      return { status: "error", message: apiErrorMessage(error) };
    const closed = data?.sessions_closed ?? 0;
    return {
      status: "done",
      message: `${closed} session${closed > 1 ? "s" : ""} fermée${closed > 1 ? "s" : ""} : la personne doit se reconnecter partout.`,
    };
  }
  return { status: "error", message: "Action inconnue." };
}
