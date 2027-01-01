/**
 * Envoi d'une demande de diagnostic (lots 2, 9 et 20C) : une visite avec une observation de
 * santé des plantes, ses photos, puis la demande. Tout passe par la file d'envoi : sans réseau,
 * la demande part au retour du réseau, dans l'ordre.
 */
import { api } from "./client";
import { uuid4 } from "./local-db";
import { submit as submitOp } from "./outbox";
import { type LocalFile, attachmentBody } from "./photos";

export type DiagnosticRequest = {
  workspace: string;
  parcel: { id: string; agroid?: string | null; local_name?: string | null };
  cycle: string | null;
  /** Culture déclarée quand il n'y a pas de cycle en cours. */
  crop?: string;
  /** Partie de la plante ; vide : l'IA la reconnaît (parcours du producteur, 01/01/2027). */
  part: string;
  partLabel: string;
  symptoms?: string[];
  note?: string;
  photos: LocalFile[];
  cropName?: string;
  /** Espace personnel : accord du producteur pour l'analyse des photos (D-12). */
  consent?: boolean;
};

export type DiagnosticSent = {
  observation: string;
  /** Identifiant du diagnostic quand il est déjà sur le serveur. */
  diagnostic: string | null;
  pending: boolean;
};

export async function sendDiagnostic(r: DiagnosticRequest): Promise<DiagnosticSent> {
  const obsId = uuid4();
  const note = (r.note ?? "").trim();
  const place = r.parcel.agroid ?? r.parcel.local_name ?? "parcelle";
  const label = `Diagnostic · ${place}${r.cropName ? ` · ${r.cropName}` : ""}`;
  // Espace personnel (lot 20C) : observation et photos du producteur, sans visite d'agent.
  const personal = r.workspace === "personal";
  const description = note || (r.partLabel ? `Photo pour diagnostic (${r.partLabel.toLowerCase()}).` : "Photo pour diagnostic.");
  const sent = personal
    ? await submitOp(api, {
        workspace: r.workspace,
        entity_type: "my_observation",
        params: {},
        label,
        payload: { id: obsId, parcel: r.parcel.id, symptoms: r.symptoms ?? [], description },
      })
    : await submitOp(api, {
        workspace: r.workspace,
        entity_type: "visit",
        params: {},
        label,
        payload: {
          parcel: r.parcel.id,
          crop_cycle: r.cycle,
          started_at: new Date().toISOString(),
          notes: "",
          observations: [
            {
              id: obsId,
              observation_type: "plant_health",
              symptoms: r.symptoms ?? [],
              description,
              ...(r.cycle || !r.crop ? {} : { crop: r.crop }),
            },
          ],
        },
      });
  let pending = sent.kind !== "applied";
  let last = `@op:${sent.op.id}`;
  for (const file of r.photos) {
    const body = attachmentBody(file, "photo_symptom", { observation: obsId });
    const p = await submitOp(api, {
      workspace: r.workspace,
      entity_type: personal ? "my_photo" : "attachment",
      params: personal ? { observation: obsId } : {},
      label: `Photo · ${place}`,
      payload: personal
        ? {
            content_base64: body.content_base64,
            original_filename: body.original_filename,
            captured_at: body.captured_at,
            width_px: body.width_px,
            height_px: body.height_px,
            _after: last,
          }
        : { ...body, _after: last },
    });
    if (p.kind !== "applied") pending = true;
    last = `@op:${p.op.id}`;
  }
  const asked = await submitOp(api, {
    workspace: r.workspace,
    entity_type: "diagnostic",
    params: {},
    label,
    payload: {
      observation: obsId,
      plant_part: r.part,
      question: note,
      ...(r.consent ? { consent: true } : {}),
      _after: last,
    },
  });
  if (asked.kind !== "applied") pending = true;
  const id = asked.kind === "applied" ? String((asked.result as { id?: string }).id ?? "") : "";
  return { observation: obsId, diagnostic: id || null, pending };
}
