"use server";

/** Cultures et zones suivies par un agronome (console PEST AI). L'API revérifie les droits. */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";

export type SpecialtyState =
  { status: "idle" | "done" } | { status: "error"; message: string };

export async function saveSpecialties(
  _prev: SpecialtyState,
  form: FormData,
): Promise<SpecialtyState> {
  const userId = String(form.get("user_id") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(userId))
    return { status: "error", message: "Agronome introuvable." };
  const api = await getApi();
  const { error, response } = await api.PUT(
    "/api/v1/platform/agronomist-profiles/{user_id}/",
    {
      params: { path: { user_id: userId } },
      body: {
        title: String(form.get("title") ?? "")
          .trim()
          .slice(0, 120),
        crops: form.getAll("crops").map(String),
        zones: form.getAll("zones").map(String),
        // Lot 26A : agronome principal, seulement pour un agronome de l'équipe PEST AI.
        ...(form.get("principal_field")
          ? { principal: form.get("principal") === "on" }
          : {}),
        // Coopératives pilotées : envoyées seulement si la fenêtre les proposait.
        ...(form.get("lead_field")
          ? { organizations: form.getAll("organizations").map(String) }
          : {}),
      },
    },
  );
  if (!response.ok) return { status: "error", message: apiErrorMessage(error) };
  revalidatePath("/admin/agronomes");
  // Lot 31 : un agronome qui devient principal reçoit son travail depuis la console.
  if (form.get("principal") === "on" && form.get("was_principal") !== "1")
    redirect(`/admin/agronomes?principal=${userId}`);
  return { status: "done" };
}
