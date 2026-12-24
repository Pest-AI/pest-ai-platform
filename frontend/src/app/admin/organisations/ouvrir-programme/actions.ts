"use server";

/** Lot 40 : « Ouvrir un programme » : tout est créé d'un coup (l'API refait chaque contrôle). */
import { revalidatePath } from "next/cache";

import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";
import { readItems } from "@/lib/monitoring";
import { toInternationalPhone } from "@/lib/phone";

export type OpenState =
  | { status: "idle" | "error"; message?: string }
  | {
      status: "done";
      programId: string;
      programName: string;
      carrierId: string;
      manager: string | null;
      code: string | null;
      emailed: boolean;
      roleAdded: boolean;
    };

const UUID = /^[0-9a-f-]{36}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const text = (form: FormData, key: string, max = 200) =>
  String(form.get(key) ?? "")
    .trim()
    .slice(0, max);

export async function openProgram(
  _prev: OpenState,
  form: FormData,
): Promise<OpenState> {
  const organization = text(form, "organization", 36);
  const name = text(form, "name", 150);
  const start = text(form, "start_date", 10);
  const end = text(form, "end_date", 10);
  const cooperatives = form
    .getAll("cooperative")
    .map(String)
    .filter((v) => UUID.test(v));
  const phone = text(form, "phone_number", 32);
  if (!UUID.test(organization))
    return { status: "error", message: "Choisissez la porteuse." };
  if (!name) return { status: "error", message: "Donnez le nom du programme." };
  if (!DATE.test(start))
    return { status: "error", message: "Indiquez la date de début." };
  if (end && (!DATE.test(end) || end < start))
    return {
      status: "error",
      message: "La date de fin précède la date de début.",
    };
  const api = await getApi();
  const { data, error } = await api.POST("/api/v1/platform/programs/open/", {
    body: {
      organization,
      name,
      description: text(form, "description", 2000),
      zone: text(form, "zone", 200),
      start_date: start,
      end_date: end || null,
      cooperatives,
      indicators: readItems(form.getAll("indicator")),
      manager: phone
        ? {
            phone_number: toInternationalPhone(phone, "SN"),
            first_name: text(form, "first_name", 100),
            last_name: text(form, "last_name", 100),
            email: text(form, "email", 254),
          }
        : null,
    },
  });
  if (!data) return { status: "error", message: apiErrorMessage(error) };
  revalidatePath("/admin/organisations");
  revalidatePath(`/admin/organisations/${organization}`);
  return {
    status: "done",
    programId: data.program.id,
    programName: data.program.name,
    carrierId: organization,
    manager: data.manager_name ?? null,
    code: data.activation_code ?? null,
    emailed: data.invitation_email === "sent",
    roleAdded: data.role_added,
  };
}
