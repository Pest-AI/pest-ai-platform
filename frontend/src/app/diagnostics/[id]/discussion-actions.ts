"use server";

/** Lot 38 : discussion interne d'un diagnostic (équipe PEST AI) ; l'API revérifie tout. */
import { revalidatePath } from "next/cache";

import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";

export type TalkState = {
  status: "idle" | "error" | "done";
  message?: string;
  round?: number;
};

const UUID = /^[0-9a-f-]{36}$/;

function audioOf(form: FormData) {
  const data = String(form.get("audio_data") ?? "");
  const mime = String(form.get("audio_mime") ?? "");
  const seconds = Number(form.get("audio_seconds") ?? 0);
  if (!data) return null;
  if (!/^audio\/[a-z0-9.+-]+$/.test(mime) || data.length > 4_500_000)
    return undefined;
  return {
    data,
    mime,
    seconds: Number.isFinite(seconds) ? Math.round(seconds) : 0,
  };
}

export async function postMessage(
  prev: TalkState,
  form: FormData,
): Promise<TalkState> {
  const id = String(form.get("id") ?? "");
  const body = String(form.get("body") ?? "")
    .trim()
    .slice(0, 4000);
  const consultant = String(form.get("consultant") ?? "");
  const audio = audioOf(form);
  if (!UUID.test(id))
    return { status: "error", message: "Diagnostic introuvable." };
  if (audio === undefined)
    return { status: "error", message: "Note vocale illisible : recommencez." };
  if (!body && !audio)
    return {
      status: "error",
      message: "Écrivez un message ou enregistrez une note vocale.",
    };
  const api = await getApi();
  const { error, response } = consultant
    ? UUID.test(consultant)
      ? await api.POST("/api/v1/diagnostic-reviews/{id}/discussion/consult/", {
          params: { path: { id } },
          body: { consultant, body, audio },
        })
      : { error: null, response: new Response(null, { status: 400 }) }
    : await api.POST("/api/v1/diagnostic-reviews/{id}/discussion/", {
        params: { path: { id } },
        body: { body, audio },
      });
  if (!response.ok)
    return {
      status: "error",
      message:
        response.status === 403
          ? "La discussion est réservée à l'équipe agronomique PEST AI."
          : apiErrorMessage(error, "Envoi impossible."),
    };
  revalidatePath(`/diagnostics/${id}`);
  return {
    status: "done",
    message: consultant ? "Demande d'avis envoyée." : "Message envoyé.",
    round: (prev.round ?? 0) + 1,
  };
}
