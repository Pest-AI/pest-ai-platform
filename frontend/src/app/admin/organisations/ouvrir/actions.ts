"use server";

/**
 * Assistant « Ouvrir une organisation » (lot 24B). Chaque étape enregistre le brouillon (organisation
 * au statut « pending ») puis passe à l'étape suivante ; une erreur revient sur l'étape avec son
 * message. L'API revérifie le rôle plateforme et chaque règle.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";
import { type StepKey, nextStep } from "@/lib/opening";
import { toInternationalPhone } from "@/lib/phone";

const UUID = /^[0-9a-f-]{36}$/;
const BASE = "/admin/organisations/ouvrir";

function to(
  id: string | null,
  step: StepKey,
  extra: Record<string, string> = {},
): never {
  const q = new URLSearchParams({
    ...(id ? { id } : {}),
    etape: step,
    ...extra,
  });
  redirect(`${BASE}?${q}`);
}

type OrgPatch = Partial<
  components["schemas"]["PatchedPlatformOrganizationRequest"]
>;

/** PATCH partiel : le type généré rend country_code obligatoire à cause de sa valeur par défaut. */
async function patchOrganization(id: string, body: OrgPatch) {
  const api = await getApi();
  return api.PATCH("/api/v1/platform/organizations/{id}/", {
    params: { path: { id } },
    body: body as components["schemas"]["PatchedPlatformOrganizationRequest"],
  });
}

const text = (form: FormData, key: string) =>
  String(form.get(key) ?? "").trim();
const list = (form: FormData, key: string) =>
  form
    .getAll(key)
    .map((v) => String(v))
    .filter((v) => /^[a-z0-9_-]{1,60}$/.test(v));

/** Étape 1 : identité, zone et communes. Crée le brouillon ou le met à jour. */
export async function saveIdentity(form: FormData) {
  const id = text(form, "id");
  const name = text(form, "name");
  const zone = text(form, "agro_zone");
  if (!name)
    to(id || null, "identite", {
      erreur: "Indiquez le nom de l'organisation.",
    });
  if (!zone)
    to(id || null, "identite", {
      erreur: "Choisissez la zone agroécologique.",
    });
  const body = {
    name,
    short_name: text(form, "short_name"),
    organization_type: (text(form, "organization_type") ||
      "cooperative") as components["schemas"]["OrganizationTypeEnum"],
    agro_zone: zone,
    communes: list(form, "communes"),
    address: text(form, "address"),
    phone_number: text(form, "phone_number")
      ? toInternationalPhone(text(form, "phone_number"), "SN")
      : "",
    email: text(form, "email"),
  };
  const api = await getApi();
  if (UUID.test(id)) {
    const { error, response } = await patchOrganization(id, body);
    if (!response.ok) to(id, "identite", { erreur: apiErrorMessage(error) });
    to(id, nextStep("identite"));
  }
  const { data, error } = await api.POST("/api/v1/platform/organizations/", {
    body: { ...body, status: "pending", country_code: "SN" },
  });
  if (!data) to(null, "identite", { erreur: apiErrorMessage(error) });
  // Lot 29 : ouverte depuis le répertoire, la fiche est reliée et passe à « Ouverte ».
  const prospect = text(form, "prospect");
  if (UUID.test(prospect)) {
    await api.POST("/api/v1/platform/prospects/{id}/organization/", {
      params: { path: { id: prospect } },
      body: { organization: data.id },
    });
    revalidatePath("/admin/repertoire");
  }
  revalidatePath("/admin/organisations");
  to(data.id, nextStep("identite"));
}

/** Étape 2 : objectifs (membres, hectares, spéculations). */
export async function saveObjectives(form: FormData) {
  const id = text(form, "id");
  if (!UUID.test(id)) to(null, "identite");
  const members = Number(text(form, "target_members"));
  const hectares = Number(text(form, "target_hectares").replace(",", "."));
  const crops = list(form, "target_crops");
  if (!Number.isInteger(members) || members < 1)
    to(id, "objectifs", { erreur: "Indiquez le nombre de producteurs visé." });
  if (!(hectares > 0))
    to(id, "objectifs", { erreur: "Indiquez la surface visée, en hectares." });
  if (!crops.length)
    to(id, "objectifs", { erreur: "Choisissez au moins une spéculation." });
  const { error, response } = await patchOrganization(id, {
    target_members: members,
    target_hectares: hectares.toFixed(2),
    target_crops: crops,
  });
  if (!response.ok) to(id, "objectifs", { erreur: apiErrorMessage(error) });
  to(id, nextStep("objectifs"));
}

/** Étape 3 : contrat (offre et dates ; les limites viennent de l'offre). */
export async function saveContract(form: FormData) {
  const id = text(form, "id");
  if (!UUID.test(id)) to(null, "identite");
  const offer = text(form, "offer");
  const start = text(form, "start_date");
  if (!UUID.test(offer)) to(id, "contrat", { erreur: "Choisissez l'offre." });
  if (!start)
    to(id, "contrat", { erreur: "Indiquez la date de début du contrat." });
  const api = await getApi();
  const res = await api.POST("/api/v1/platform/organizations/{id}/contracts/", {
    params: { path: { id } },
    body: {
      offer,
      start_date: start,
      end_date: text(form, "end_date") || null,
      signed_on: text(form, "signed_on") || null,
      signatory: text(form, "signatory"),
    },
  });
  if (!res.response.ok)
    to(id, "contrat", { erreur: apiErrorMessage(res.error) });
  revalidatePath("/admin/contrats");
  to(id, nextStep("contrat"));
}

const PLATFORM = {
  agent: "/api/v1/platform/agents/",
  agronomist: "/api/v1/platform/agronomists/",
} as const;

/**
 * Étape 4 : affecter une personne (choisie dans la recherche ou nouvelle). Le gérant est invité
 * comme administrateur de l'organisation ; l'agent et l'agronome par les routes de la console.
 * Un numéro déjà inscrit reprend le compte existant.
 */
export async function addPerson(form: FormData) {
  const id = text(form, "id");
  if (!UUID.test(id)) to(null, "identite");
  const role = text(form, "role");
  const phone = text(form, "phone_number");
  const first = text(form, "first_name");
  const last = text(form, "last_name");
  if (!phone)
    to(id, "equipe", {
      erreur: "Choisissez une personne ou indiquez son téléphone.",
      role,
    });
  const phoneNumber = toInternationalPhone(phone, "SN");
  const api = await getApi();
  let message = "";
  let code = "";
  let emailed = "";
  if (role === "manager") {
    const { data, error } = await api.POST(
      "/api/v1/platform/organizations/{id}/admins/",
      {
        params: { path: { id } },
        body: {
          phone_number: phoneNumber,
          first_name: first,
          last_name: last,
          // Lot 28B : obligatoire pour une ONG.
          email: text(form, "email"),
        },
      },
    );
    if (!data) message = apiErrorMessage(error);
    else {
      code = data.activation_code ?? "";
      if (data.invitation_email === "sent") emailed = text(form, "email");
    }
  } else if (role === "agent" || role === "agronomist") {
    const email = text(form, "email");
    if (role === "agronomist" && !email)
      to(id, "equipe", {
        erreur: "Indiquez l'e-mail : l'agronome s'en sert pour se connecter.",
        role,
      });
    const fn = api.POST as unknown as (
      p: string,
      init: { body?: unknown },
    ) => Promise<{
      data?: {
        activation_code?: string | null;
        invitation_email?: string | null;
        user?: { email?: string | null };
      };
      error?: unknown;
    }>;
    const { data, error } = await fn(PLATFORM[role], {
      body: {
        organization: id,
        phone_number: phoneNumber,
        first_name: first,
        last_name: last,
        ...(role === "agronomist" ? { email } : {}),
        employer: text(form, "employer") || "pest_ai",
      },
    });
    if (!data) message = apiErrorMessage(error);
    else {
      code = data.activation_code ?? "";
      if (data.invitation_email === "sent") emailed = email;
    }
  } else {
    message = "Choisissez le rôle de la personne.";
  }
  if (message) to(id, "equipe", { erreur: message, role });
  revalidatePath("/admin/utilisateurs");
  to(
    id,
    "equipe",
    code
      ? {
          code,
          personne: `${first} ${last}`.trim() || phoneNumber,
          ...(emailed ? { courriel: emailed } : {}),
        }
      : {},
  );
}

/**
 * Étape 4 : désigner l'agronome référent, choisi dans l'équipe PEST AI. L'API lui ouvre l'accès
 * à l'organisation (lot 13) et refuse un agronome hors équipe.
 */
export async function setLead(form: FormData) {
  const id = text(form, "id");
  if (!UUID.test(id)) to(null, "identite");
  const lead = text(form, "lead_agronomist");
  if (!UUID.test(lead))
    to(id, "equipe", { erreur: "Choisissez l’agronome référent." });
  const { error, response } = await patchOrganization(id, {
    lead_agronomist: lead,
  });
  if (!response.ok) to(id, "equipe", { erreur: apiErrorMessage(error) });
  to(id, "equipe");
}

/**
 * Étape 5 : première campagne d'après une campagne de référence de la zone (lot 24E). Saison,
 * année, dates et spéculations en héritent ; l'API vérifie la zone et que la référence est
 * publiée et actuelle.
 */
export async function chooseReference(form: FormData) {
  const id = text(form, "id");
  if (!UUID.test(id)) to(null, "identite");
  const reference = text(form, "reference");
  if (!UUID.test(reference))
    to(id, "campagne", { erreur: "Choisissez une campagne type." });
  const api = await getApi();
  const { data, error } = await api.POST(
    "/api/v1/platform/organizations/{id}/campaigns/",
    {
      params: { path: { id } },
      body: { reference },
    },
  );
  if (!data) to(id, "campagne", { erreur: apiErrorMessage(error) });
  to(id, "campagne", { campagne: data.name });
}

/** Étape 6 : ouvrir l'organisation (statut « active »). L'assistant vérifie la règle avant. */
export async function openOrganization(form: FormData) {
  const id = text(form, "id");
  if (!UUID.test(id)) to(null, "identite");
  const { error, response } = await patchOrganization(id, { status: "active" });
  if (!response.ok) to(id, "recapitulatif", { erreur: apiErrorMessage(error) });
  revalidatePath("/admin/organisations");
  redirect(`/admin/organisations/${id}?ouverte=1`);
}
