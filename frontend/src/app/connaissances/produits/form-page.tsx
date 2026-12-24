import { notFound, redirect } from "next/navigation";

import { PageHeader } from "@/components/app-shell";
import { getApi } from "@/lib/api/client";
import { canEdit, getKnowledgeAccess } from "@/lib/knowledge";

import { KnowledgeShell } from "../shell";
import { loadProductChoices } from "./choices";
import { EMPTY_PRODUCT, ProductDialog } from "./product-dialog";

const BASE = "/connaissances/produits";

/** Lot 34 : produit homologué en page entière (ajout, ou modification si `id`). */
export async function ProductFormPage({ id }: { id?: string }) {
  const access = await getKnowledgeAccess();
  if (!canEdit(access, "products")) redirect(BASE); // lot 42 : une tâche sur ce volet
  const api = await getApi();
  const [{ cropChoices, issueChoices }, one] = await Promise.all([
    loadProductChoices(api),
    id
      ? api.GET("/api/v1/knowledge/products/{id}/", {
          params: { path: { id } },
        })
      : null,
  ]);
  const p = one?.data;
  if (id && !p) notFound();
  const title = p ? p.name : "Nouveau produit homologué";
  return (
    <KnowledgeShell
      breadcrumbs={["Produits homologués", title]}
      activeHref={BASE}
    >
      <PageHeader
        context="Produits homologués"
        title={title}
        description="Tel qu'il figure sur la liste officielle d'homologation. Seuls les produits homologués pour la culture et le problème peuvent être recommandés."
      />
      <ProductDialog
        page={{ back: BASE }}
        trigger=""
        crops={cropChoices}
        issues={issueChoices}
        value={
          p
            ? {
                id: p.id,
                name: p.name ?? "",
                active_ingredients: p.active_ingredients ?? "",
                formulation: p.formulation ?? "",
                registration_number: p.registration_number ?? "",
                registration_holder: p.registration_holder ?? "",
                distributor: p.distributor ?? "",
                dose: p.dose ?? "",
                pre_harvest_days: p.pre_harvest_days ?? null,
                toxicity_class: p.toxicity_class ?? "",
                safety_note: p.safety_note ?? "",
                valid_until: p.valid_until ?? null,
                source: p.source ?? "",
                crops: p.crops ?? [],
                issues: p.issues ?? [],
                status: p.status ?? "active",
              }
            : EMPTY_PRODUCT
        }
      />
    </KnowledgeShell>
  );
}
