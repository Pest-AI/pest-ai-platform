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

/** Lot 44D : valider et envoyer (producteur, visite d'agent), ou visite d'abord. */
export async function sendSignal(form: FormData): Promise<void> {
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) redirect("/agronome/satellite");
  const mode = String(form.get("mode") ?? "send");
  const agentId = String(form.get("agent") ?? "");
  const withVisit = mode === "visit" || form.get("with_visit") === "on";
  const toProducer = mode === "send" && form.get("to_producer") === "on";
  const visitOn = String(form.get("visit_on") ?? "");
  if (withVisit && !UUID.test(agentId))
    redirect(`/agronome/satellite?id=${id}&erreur=agent`);
  const api = await getApi();
  const { response } = await api.POST("/api/v1/satellite/signals/{id}/send/", {
    params: { path: { id } },
    body: {
      text: String(form.get("text") ?? "").slice(0, 600),
      to_producer: toProducer,
      agent: withVisit ? agentId : null,
      visit_on:
        withVisit && /^\d{4}-\d{2}-\d{2}$/.test(visitOn) ? visitOn : null,
    },
  });
  revalidatePath("/agronome/satellite");
  revalidatePath("/agronome");
  if (!response.ok) redirect(`/agronome/satellite?id=${id}&erreur=envoi`);
  redirect(
    `/agronome/satellite?statut=validated&id=${id}&fait=${toProducer ? "envoyee" : "visite"}`,
  );
}

export async function recordOutcome(form: FormData): Promise<void> {
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) redirect("/agronome/satellite");
  const outcome =
    form.get("outcome") === "false_alarm" ? "false_alarm" : "confirmed";
  const api = await getApi();
  const { response } = await api.POST(
    "/api/v1/satellite/signals/{id}/outcome/",
    {
      params: { path: { id } },
      body: { outcome, note: String(form.get("note") ?? "").slice(0, 500) },
    },
  );
  revalidatePath("/agronome/satellite");
  redirect(
    `/agronome/satellite?statut=validated&id=${id}${response.ok ? "&fait=resultat" : "&erreur=resultat"}`,
  );
}
