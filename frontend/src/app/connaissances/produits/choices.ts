import "server-only";

import type { getApi } from "@/lib/api/client";

import type { Choice } from "./product-dialog";

/** Lot 34 : cultures et problèmes proposés dans le formulaire des produits (liste et page). */
export async function loadProductChoices(
  api: Awaited<ReturnType<typeof getApi>>,
) {
  const crops = await api.GET("/api/v1/knowledge/crops/");
  // Toute la base (paginée par 50) pour choisir les problèmes visés.
  const issueRows: {
    code: string;
    name_fr: string;
    crops: { label: string }[];
  }[] = [];
  for (let page = 1; page <= 10; page++) {
    const { data } = await api.GET("/api/v1/knowledge/issues/", {
      params: { query: { page } },
    });
    if (!data) break;
    issueRows.push(...data.results);
    if (!data.next) break;
  }
  const cropChoices: Choice[] = (crops.data ?? [])
    .filter((c) => c.is_active)
    .map((c) => ({ code: c.code, name: c.name_fr }));
  const cropName = Object.fromEntries(
    (crops.data ?? []).map((c) => [c.code, c.name_fr]),
  );
  const cropCode = Object.fromEntries(
    (crops.data ?? []).map((c) => [c.name_fr, c.code]),
  );
  const issueChoices: Choice[] = issueRows
    .map((i) => ({
      code: i.code,
      name: i.name_fr,
      crops: i.crops.map((c) => cropCode[c.label] ?? ""),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const issueName = Object.fromEntries(
    issueChoices.map((i) => [i.code, i.name]),
  );

  return { cropChoices, issueChoices, cropName, issueName };
}
