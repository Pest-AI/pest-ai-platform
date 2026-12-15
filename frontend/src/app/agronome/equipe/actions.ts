"use server";

/** Lot 26B : un agronome principal désigne le référent d'une coopérative (invitation). */
import { revalidatePath } from "next/cache";

import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";

export type DesignateState = {
  status: "idle" | "error" | "done";
  message?: string;
};
const UUID = /^[0-9a-f-]{36}$/i;

export async function designate(
  _prev: DesignateState,
  form: FormData,
): Promise<DesignateState> {
  const organization = String(form.get("organization") ?? "");
  const agronomist = String(form.get("agronomist") ?? "");
  if (!UUID.test(organization) || !UUID.test(agronomist))
    return { status: "error", message: "Choisissez un agronome." };
  const api = await getApi();
  const { error, response } = await api.POST(
    "/api/v1/agronomist/team/designate/",
    { body: { organization, agronomist } },
  );
  if (!response.ok) return { status: "error", message: apiErrorMessage(error) };
  revalidatePath("/agronome/equipe");
  return { status: "done", message: "Invitation envoyée." };
}
