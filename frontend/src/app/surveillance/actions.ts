"use server";

import { revalidatePath } from "next/cache";

import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";

export type FormState = { status: "idle" | "error" | "done"; message?: string };

const text = (form: FormData, name: string, max = 4000) =>
  String(form.get(name) ?? "")
    .trim()
    .slice(0, max);

/** Publier une alerte de zone (équipe PEST AI) : les organisations de la zone sont prévenues. */
export async function publishAlert(_prev: FormState, form: FormData): Promise<FormState> {
  const api = await getApi();
  const { data, error, response } = await api.POST("/api/v1/zone-alerts/", {
    body: {
      zone: text(form, "zone", 32),
      crop: text(form, "crop", 32),
      level: (text(form, "level", 16) || "warning") as "warning",
      title: text(form, "title", 160),
      message: text(form, "message"),
      valid_until: text(form, "valid_until", 10),
    },
  });
  if (!response.ok || !data) {
    return { status: "error", message: response.status === 403 ? "Réservé à l'équipe agronomique PEST AI." : apiErrorMessage(error, "Publication impossible.") };
  }
  revalidatePath("/surveillance");
  const n = data.recipients ?? 0;
  return { status: "done", message: `Alerte publiée : ${n} personne${n > 1 ? "s" : ""} prévenue${n > 1 ? "s" : ""}.` };
}
