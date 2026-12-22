import { ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { canEdit, getKnowledgeAccess } from "@/lib/knowledge";

import { CultureFilter, cultureParam } from "../culture-filter";
import { KnowledgeShell } from "../shell";
import { loadProductChoices } from "./choices";

export const metadata: Metadata = { title: "Produits homologués" };

/**
 * Catalogue des produits phytosanitaires homologués. Un agronome ne recommande qu'un produit
 * d'ici, autorisé pour la culture et le problème ; l'IA n'en recommande jamais.
 */
export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ culture?: string }>;
}) {
  // Lot 41 : « ?culture= » depuis une culture confiée.
  const culture = cultureParam((await searchParams).culture);
  const access = await getKnowledgeAccess();
  const api = await getApi();
  const [products, { cropName, issueName }] = await Promise.all([
    api.GET("/api/v1/knowledge/products/"),
    loadProductChoices(api),
  ]);
  const rows = (products.data ?? []).filter(
    (r) => !culture || (r.crops ?? []).includes(culture),
  );

  return (
    <KnowledgeShell
      breadcrumbs={["Produits homologués"]}
      activeHref="/connaissances/produits"
    >
      <PageHeader
        context="Référentiels"
        title="Produits homologués"
        description="Seuls ces produits peuvent être recommandés par un agronome, pour les cultures et problèmes indiqués. L'IA n'en recommande jamais."
        actions={
          canEdit(access, "products", culture || null) ? (
            <Button asChild size="sm">
              <Link href="/connaissances/produits/nouveau">
                Ajouter un produit
              </Link>
            </Button>
          ) : null
        }
      />
      <CultureFilter
        culture={culture}
        name={cropName[culture]}
        href="/connaissances/produits"
      />
      {rows.length === 0 ? (
        <Card className="mt-6 flex flex-col items-center px-6 py-14 text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-brand-50 text-forest">
            <ShieldCheck className="size-7" aria-hidden />
          </span>
          <p className="mt-4 font-display text-[17px] font-bold">
            Catalogue encore vide
          </p>
          <p className="mt-1 max-w-md text-[14px] text-muted">
            Ajoutez les produits de la liste d&apos;homologation fournie par les
            distributeurs. Tant que le catalogue est vide, les réponses donnent
            des gestes et des conduites à tenir, sans produit.
          </p>
        </Card>
      ) : (
        <Card className="mt-6 overflow-hidden">
          <ul aria-label="Produits">
            {rows.map((p) => (
              <li
                key={p.id}
                className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4 last:border-0"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-[15px] font-semibold">{p.name}</span>
                    {p.registration_number ? (
                      <span className="tabular font-mono text-[12.5px] text-muted">
                        {p.registration_number}
                      </span>
                    ) : null}
                    <StatusPill
                      tone={p.status === "active" ? "success" : "neutral"}
                    >
                      {p.status_label}
                    </StatusPill>
                  </span>
                  <span className="mt-0.5 block text-[13.5px]">
                    {p.active_ingredients}
                  </span>
                  <span className="mt-0.5 block text-[13px] text-muted">
                    Dose {p.dose}
                    {p.pre_harvest_days !== null
                      ? ` · ${p.pre_harvest_days} j avant récolte`
                      : ""}
                    {p.toxicity_class ? ` · ${p.toxicity_class}` : ""}
                    {p.valid_until
                      ? ` · jusqu'au ${new Date(p.valid_until).toLocaleDateString("fr-FR")}`
                      : ""}
                  </span>
                  <span className="mt-1 block text-[13px] text-muted">
                    {(p.crops ?? []).map((c) => cropName[c] ?? c).join(", ") ||
                      "Aucune culture"}{" "}
                    ·{" "}
                    {(p.issues ?? [])
                      .map((i) => issueName[i] ?? i)
                      .join(", ") || "aucun problème visé"}
                  </span>
                </span>
                {canEdit(access, "products", p.crops ?? []) ? (
                  <Button asChild size="sm" variant="ghost">
                    <Link href={`/connaissances/produits/${p.id}`}>
                      Modifier
                    </Link>
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </KnowledgeShell>
  );
}
