/**
 * GET /observations/export : observations terrain (filtres de la page, campagne comprise) en CSV.
 * L'API revérifie la session, l'espace et la permission de consultation des observations.
 */
import { NextResponse } from "next/server";

import { currentWorkspace, getApi } from "@/lib/api/client";
import { toCsv } from "@/lib/csv";

const MAX_PAGES = 40; // 2 000 observations au plus par export
const UUID = /^[0-9a-f-]{36}$/;
const SEVERITY_LABELS: Record<string, string> = { high: "Forte", medium: "Moyenne", low: "Faible" };

export async function GET(request: Request) {
  const workspace = await currentWorkspace();
  if (!workspace) return NextResponse.redirect(new URL("/espaces", request.url));
  const url = new URL(request.url);
  const get = (key: string) => url.searchParams.get(key) ?? "";
  const uuid = (key: string) => (UUID.test(get(key)) ? get(key) : undefined);
  const period = ["7", "30", "90"].includes(get("periode")) ? Number(get("periode")) : 0;
  const query = {
    q: get("q").trim().slice(0, 80) || undefined,
    severity: ["high", "high,medium", "low"].includes(get("gravite")) ? get("gravite") : undefined,
    type: /^[a-z_]{2,32}$/.test(get("type")) ? get("type") : undefined,
    crop: uuid("culture"),
    parcel: uuid("parcelle"),
    campaign: uuid("campagne"),
    photos: get("photos") === "1" ? true : undefined,
    since: period ? new Date(Date.now() - period * 86_400_000).toISOString().slice(0, 10) : undefined,
  };

  const api = await getApi();
  const header = { "X-Workspace": workspace };
  const refs = (await api.GET("/api/v1/visits/referentials/", { params: { header } })).data;
  const label = (items: { value: string; label: string }[] | undefined, v: string) => items?.find((i) => i.value === v)?.label ?? v;
  const rows: unknown[][] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const { data, response } = await api.GET("/api/v1/observations/", { params: { header, query: { ...query, page } } });
    if (response.status === 401) return NextResponse.redirect(new URL("/connexion?erreur=session", request.url));
    if (!data) return new NextResponse("Export impossible : accès refusé.", { status: response.status || 500 });
    for (const o of data.results) {
      const symptoms = Array.isArray(o.symptoms) ? (o.symptoms as string[]) : [];
      rows.push([
        `OBS-${o.id.replace(/-/g, "").slice(0, 8).toUpperCase()}`,
        new Date(o.observed_at).toLocaleString("fr-FR", { timeZone: "Africa/Dakar" }),
        o.campaign?.label ?? "",
        o.parcel.agroid ?? "",
        o.parcel.name,
        o.producer?.label ?? "",
        o.crop_name,
        label(refs?.observation_types, o.observation_type),
        symptoms.map((s) => label(refs?.symptoms, s)).join(", "),
        o.severity ? (SEVERITY_LABELS[o.severity] ?? o.severity) : "",
        o.affected_share ? label(refs?.affected_share, o.affected_share) : "",
        o.attachments.filter((a) => a.content_type.startsWith("image/")).length,
        o.observed_by_name,
        o.description,
      ]);
    }
    if (!data.next) break;
  }
  const csv = toCsv(
    ["Référence", "Date", "Campagne", "AgroID", "Parcelle", "Producteur", "Culture", "Catégorie", "Symptômes", "Gravité", "Part touchée", "Photos", "Agent", "Description"],
    rows,
  );
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="observations-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
