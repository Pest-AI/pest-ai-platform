/**
 * GET /agronome/carte/parcelles?bbox=…&org=…&culture=… : contours des parcelles des
 * coopératives de l'agronome dans la zone affichée (GeoJSON), pour sa Carte (lot 25C).
 *
 * Route du Web OS (hors /api/) ; l'API revérifie qu'il est le référent de ces coopératives.
 */
import { NextResponse } from "next/server";

import { getApi } from "@/lib/api/client";
import { bboxParam, parseBbox } from "@/lib/parcels";

const UUID = /^[0-9a-f-]{36}$/i;
const CODE = /^[a-z_]{1,32}$/;

export async function GET(request: Request) {
  const url = new URL(request.url);
  const bbox = parseBbox(url.searchParams.get("bbox"));
  if (!bbox)
    return NextResponse.json({ detail: "Emprise invalide." }, { status: 400 });
  const org = url.searchParams.get("org") ?? "";
  const crop = url.searchParams.get("culture") ?? "";
  const api = await getApi();
  const { data, response } = await api.GET("/api/v1/agronomist/parcels/map/", {
    params: {
      query: {
        bbox: bboxParam(bbox),
        organization: UUID.test(org) ? org : undefined,
        crop: CODE.test(crop) ? crop : undefined,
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
