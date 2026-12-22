"use server";

import { revalidatePath } from "next/cache";

import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";

export type AdviceState = {
  status: "idle" | "error" | "done";
  message?: string;
};
const UUID = /^[0-9a-f-]{36}$/i;
const CODE = /^[a-z_]{0,32}$/;

/** Lot 25D et 25E : envoyer un conseil, écrit ou vocal, aux producteurs d'une coopérative. */
export async function sendAdvice(
  _prev: AdviceState,
  form: FormData,
): Promise<AdviceState> {
  const organization = String(form.get("organization") ?? "");
  const crop = String(form.get("crop") ?? "");
  const title = String(form.get("title") ?? "").trim();
  const text = String(form.get("text") ?? "").trim();
  if (!UUID.test(organization))
    return { status: "error", message: "Choisissez une coopérative." };
  if (!CODE.test(crop))
    return { status: "error", message: "Culture inconnue." };
  if (title.length < 3)
    return { status: "error", message: "Donnez un titre au conseil." };
  // Lot 25E : message vocal enregistré dans le navigateur (base64).
  const audioData = String(form.get("audio_data") ?? "");
  const mime = String(form.get("audio_mime") ?? "");
  const seconds = Number(form.get("audio_seconds") ?? 0);
  const audio =
    audioData &&
    /^audio\/[a-z0-9.+-]+$/.test(mime) &&
    audioData.length < 4_500_000
      ? {
          data: audioData,
          mime,
          seconds:
            Number.isFinite(seconds) && seconds > 0 ? seconds : undefined,
        }
      : undefined;
  if (audioData && !audio)
    return {
      status: "error",
      message: "Message vocal illisible : recommencez.",
    };
  if (!audio && text.length < 10)
    return {
      status: "error",
      message: "Écrivez le conseil (10 caractères au moins) ou enregistrez-le.",
    };
  const api = await getApi();
  const { error, data, response } = await api.POST(
    "/api/v1/agronomist/advice/",
    {
      body: {
        organization,
        crop: crop || undefined,
        title: title.slice(0, 80),
        text: text.slice(0, 600),
        audio,
      },
    },
  );
  if (!response.ok || !data)
    return { status: "error", message: apiErrorMessage(error) };
  revalidatePath("/agronome/conseils");
  return {
    status: "done",
    message: `Conseil envoyé à ${data.recipients} producteur${data.recipients > 1 ? "s" : ""}.`,
  };
}
