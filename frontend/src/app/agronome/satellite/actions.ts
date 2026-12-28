"use server";

/** Lot 44C : valider ou rejeter une alerte satellite (l'API revérifie le périmètre). */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getApi } from "@/lib/api/client";

const UUID = /^[0-9a-f-]{36}$/i;
const REASONS = [
  "clouds",
  "outline",
  "variety",
  "already_handled",
  "other",
] as const;

export async function reviewSignal(form: FormData): Promise<void> {
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) redirect("/agronome/satellite");
  const decision =
    form.get("decision") === "rejected" ? "rejected" : "validated";
  const reason = String(form.get("reject_reason") ?? "");
  if (
    decision === "rejected" &&
    !REASONS.includes(reason as (typeof REASONS)[number])
  ) {
    redirect(`/agronome/satellite?id=${id}&erreur=motif`);
  }
  const api = await getApi();
  const { response } = await api.POST(
    "/api/v1/satellite/signals/{id}/review/",
    {
      params: { path: { id } },
      body: {
        decision,
        reject_reason:
          decision === "rejected" ? (reason as (typeof REASONS)[number]) : "",
        note: String(form.get("note") ?? "").slice(0, 500),
        recommendation:
          decision === "validated"
            ? String(form.get("recommendation") ?? "").slice(0, 1000)
            : "",
      },
    },
  );
  revalidatePath("/agronome/satellite");
  revalidatePath("/agronome");
  if (!response.ok)
    redirect(`/agronome/satellite?id=${id}&erreur=${response.status}`);
  redirect(
    `/agronome/satellite?fait=${decision === "validated" ? "validee" : "rejetee"}`,
  );
}
