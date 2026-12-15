"use server";

/** Lot 26B : répondre à une invitation à rejoindre une coopérative (l'API revérifie tout). */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getApi } from "@/lib/api/client";

const UUID = /^[0-9a-f-]{36}$/i;

export async function answerInvitation(form: FormData): Promise<void> {
  const organization = String(form.get("organization") ?? "");
  const answer = form.get("answer") === "accept" ? "accept" : "decline";
  if (!UUID.test(organization)) redirect("/agronome");
  const api = await getApi();
  const path =
    answer === "accept"
      ? "/api/v1/agronomist/invitations/{organization_id}/accept/"
      : "/api/v1/agronomist/invitations/{organization_id}/decline/";
  const { response } = await api.POST(path, {
    params: { path: { organization_id: organization } },
  });
  revalidatePath("/agronome");
  revalidatePath("/agronome/cooperatives");
  if (!response.ok) redirect("/agronome?invitation=erreur");
  redirect(
    answer === "accept"
      ? "/agronome/cooperatives?invitation=acceptee"
      : "/agronome?invitation=refusee",
  );
}
