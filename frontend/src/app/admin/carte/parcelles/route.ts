/**
 * GET /admin/carte/parcelles?bbox=…&type=…&org=…&zone=…&culture=… : contours des parcelles du
 * réseau dans la zone affichée (GeoJSON), pour la Carte de la console (lot 24D).
 *
 * Route du Web OS (hors /api/) ; l'API revérifie le rôle plateforme.
 */
import { NextResponse } from "next/server";

import { getApi } from "@/lib/api/client";
import { overviewFilters } from "@/lib/overview";
import { bboxParam, parseBbox } from "@/lib/parcels";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const bbox = parseBbox(url.searchParams.get("bbox"));
  if (!bbox)
    return NextResponse.json({ detail: "Emprise invalide." }, { status: 400 });
  const f = overviewFilters(Object.fromEntries(url.searchParams));
  const api = await getApi();
  const { data, response } = await api.GET("/api/v1/platform/parcels/map/", {
    params: {
      query: {
        bbox: bboxParam(bbox),
        organization_type: f.organization_type,
        organization: f.organization,
        zone: f.zone,
        crop: f.crop,
      },
    },
  });
  if (!data)
    return NextResponse.json(
      { detail: "Carte indisponible." },
      { status: response.status || 502 },
    );
  // Couche « Cultures » : la couleur se lit sur le nom de la culture (comme la légende).
  const features = data.features.map((feature) => ({
    ...feature,
    properties: { ...feature.properties, crop: feature.properties.crop_name },
  }));
  return NextResponse.json(
    { ...data, features },
    { headers: { "Cache-Control": "no-store" } },
  );
}
