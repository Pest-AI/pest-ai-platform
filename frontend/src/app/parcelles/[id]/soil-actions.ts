"use server";

import { revalidatePath } from "next/cache";

import { currentWorkspace, getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";

export type SoilReviewState = {
  status: "idle" | "error" | "done";
  message?: string;
};
const UUID = /^[0-9a-f-]{36}$/;

/** L'agronome valide ou corrige le bilan de sol affiché (lot 16b). */
export async function reviewSoil(
  _prev: SoilReviewState,
  form: FormData,
): Promise<SoilReviewState> {
  const id = String(form.get("parcel") ?? "");
  const decision =
    form.get("decision") === "corrected" ? "corrected" : "validated";
  const note = String(form.get("note") ?? "")
    .trim()
    .slice(0, 2000);
  const basis = String(form.get("basis") ?? "").slice(0, 500);
  if (!UUID.test(id)) return { status: "error", message: "Parcelle inconnue." };
  if (decision === "corrected" && !note)
    return {
      status: "error",
      message:
        "Écrivez la correction : elle sera lue par l'agent et le producteur.",
    };
  const workspace = await currentWorkspace();
  if (!workspace)
    return { status: "error", message: "Choisissez d'abord un espace." };
  const api = await getApi();
  const { error, response } = await api.POST(
    "/api/v1/parcels/{id}/soil-assessment/review/",
    {
      params: { header: { "X-Workspace": workspace }, path: { id } },
      body: { decision, note, basis },
    },
  );
  if (!response.ok) {
    return {
      status: "error",
      message:
        response.status === 409
          ? "Le bilan a changé (nouvelle mesure ou cultures) : rechargez la page."
          : apiErrorMessage(error),
    };
  }
  revalidatePath(`/parcelles/${id}`);
  return { status: "done" };
}
