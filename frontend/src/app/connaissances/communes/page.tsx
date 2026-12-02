import type { Metadata } from "next";

import { PageHeader } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";

import { KnowledgeShell } from "../shell";

export const metadata: Metadata = { title: "Communes" };

/** Référentiel des communes (découpage officiel, recensement 2023), Vallée d'abord. */
export default async function CommunesPage() {
  const api = await getApi();
  const { data } = await api.GET("/api/v1/communes/");
  const rows = data ?? [];
  const departments = [...new Set(rows.map((r) => r.department))];
  return (
    <KnowledgeShell
      breadcrumbs={["Communes"]}
      activeHref="/connaissances/communes"
    >
      <PageHeader
        context="Référentiels"
        title="Communes"
        description={`${rows.length} communes de la Vallée du Fleuve Sénégal, d'après le découpage officiel (recensement 2023). Le secteur (délégation de la SAED) choisit le calendrier cultural de chaque parcelle.`}
      />
      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {departments.map((d) => {
          const items = rows.filter((r) => r.department === d);
          const first = items[0];
          return (
            <Card key={d} className="rounded-2xl p-5">
              <h2 className="text-[15px] font-semibold">Département de {d}</h2>
              <p className="text-[13px] text-muted">
                Région de {first?.region} · secteur {first?.sector_label || "—"}{" "}
                · {items.length} communes
              </p>
              <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-[13.5px]">
                {items.map((c) => (
                  <li
                    key={c.code}
                    title={
                      c.arrondissement
                        ? `Arrondissement de ${c.arrondissement}`
                        : undefined
                    }
                  >
                    {c.name}
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
      </div>
      <p className="mt-4 text-[12.5px] text-muted">
        Source : vie-publique.sn (référentiel officiel des collectivités,
        recensement 2023). Secteurs proposés, à valider par l&apos;équipe
        agronomique.
      </p>
    </KnowledgeShell>
  );
}
