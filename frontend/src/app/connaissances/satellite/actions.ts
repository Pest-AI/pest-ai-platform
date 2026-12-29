"use server";

/** Lot 44C : courbes de végétation et seuils des règles satellite (l'API revérifie tout). */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getApi } from "@/lib/api/client";

const PAGE = "/connaissances/satellite";
const UUID = /^[0-9a-f-]{36}$/i;
const SEASONS = ["", "rainy", "cold_dry", "hot_dry", "other"] as const;

function done(status: number, ok: string) {
  revalidatePath(PAGE);
  redirect(
    status >= 200 && status < 300
      ? `${PAGE}?fait=${ok}`
      : `${PAGE}?erreur=${status}`,
  );
}

/** « jour ; bas ; haut » par ligne, virgule ou point décimal. */
function parsePoints(text: string) {
  return text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [day, low, high] = line
        .split(/[;\t]|\s+/)
        .map((v) => Number(v.replace(",", ".")));
      return {
        day: Math.round(day ?? NaN),
        low: low ?? NaN,
        high: high ?? NaN,
      };
    });
}

export async function proposeCurve(form: FormData): Promise<void> {
  const crop = String(form.get("crop") ?? "");
  const season = String(form.get("season_type") ?? "");
  const points = parsePoints(String(form.get("points") ?? ""));
  if (
    !/^[a-z_]{2,32}$/.test(crop) ||
    points.some((p) => [p.day, p.low, p.high].some(Number.isNaN))
  ) {
    redirect(`${PAGE}?erreur=points`);
  }
  const api = await getApi();
  const { response } = await api.POST("/api/v1/satellite/curves/", {
    body: {
      crop,
      season_type: SEASONS.includes(season as (typeof SEASONS)[number])
        ? (season as (typeof SEASONS)[number])
        : "",
      points,
      source: String(form.get("source") ?? "").slice(0, 300),
      note: "",
    },
  });
  done(response.status, "proposee");
}

export async function decideCurve(form: FormData): Promise<void> {
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) redirect(PAGE);
  const api = await getApi();
  const { response } =
    form.get("decision") === "retire"
      ? await api.POST("/api/v1/satellite/curves/{id}/retire/", {
          params: { path: { id } },
        })
      : await api.POST("/api/v1/satellite/curves/{id}/validate/", {
          params: { path: { id } },
        });
  done(
    response.status,
    form.get("decision") === "retire" ? "retiree" : "validee",
  );
}

export async function updateRule(form: FormData): Promise<void> {
  const code = String(form.get("code") ?? "");
  if (!/^R[1-7]$/.test(code)) redirect(PAGE);
  const params: Record<string, number> = {};
  for (const [key, value] of form.entries()) {
    if (!key.startsWith("p:")) continue;
    const n = Number(String(value).replace(",", "."));
    if (Number.isNaN(n)) redirect(`${PAGE}?erreur=seuil`);
    params[key.slice(2)] = n;
  }
  const api = await getApi();
  const { response } = await api.PATCH("/api/v1/satellite/rules/{code}/", {
    params: { path: { code } },
    body: {
      params,
      enabled: form.get("enabled") === "on",
      params_validated: form.get("params_validated") === "on",
    },
  });
  done(response.status, "regle");
}
