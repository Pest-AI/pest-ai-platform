import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { getEditorialFrame } from "@/lib/editorial-server";
import { formatDate } from "@/lib/spaces";

import { removeEditor } from "./actions";
import { AddEditorForm } from "./add-form";

export const metadata: Metadata = { title: "Rédacteurs du site · Console" };

/** Lot Ressources : personnes autorisées à rédiger et publier les ressources du site. */
export default async function EditorsPage() {
  const { api, shell, admin } = await getEditorialFrame();
  if (!admin) redirect("/admin/ressources");
  const { data } = await api.GET("/api/v1/platform/content-editors/");
  const editors = data ?? [];
  return (
    <AppShell
      {...shell}
      activeHref="/admin/ressources/redacteurs"
      breadcrumbs={[shell.workspace.name, "Ressources du site", "Rédacteurs"]}
    >
      <PageHeader
        back={{ href: "/admin/ressources", label: "Ressources du site" }}
        title="Rédacteurs du site"
        description="Les rédacteurs écrivent et publient les articles et les actualités de pestai.africa. Ils n'ont accès à aucune donnée des organisations, et se connectent avec la double authentification. Les super-admins sont rédacteurs d'office."
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card className="overflow-hidden rounded-2xl">
          {editors.length === 0 ? (
            <p className="px-6 py-14 text-center text-[14px] text-muted">
              Aucun rédacteur désigné. Ajoutez une personne qui a déjà un compte PEST AI.
            </p>
          ) : (
            <table className="w-full text-left text-[14px]">
              <thead className="bg-surface text-[12px] text-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold">Personne</th>
                  <th className="px-4 py-3 font-semibold">Téléphone</th>
                  <th className="px-4 py-3 font-semibold">Depuis le</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {editors.map((e) => (
                  <tr key={e.id} className="border-t border-line">
                    <td className="px-4 py-3 font-semibold text-ink">{e.full_name}</td>
                    <td className="px-4 py-3 text-muted">{e.phone_number}</td>
                    <td className="px-4 py-3 text-muted">{formatDate(e.created_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <form action={removeEditor}>
                        <input type="hidden" name="id" value={e.id} />
                        <button type="submit" className="text-[13px] font-semibold text-danger hover:underline">
                          Retirer
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        <Card className="rounded-2xl p-5">
          <p className="mb-3 text-[15px] font-semibold text-ink">Ajouter un rédacteur</p>
          <AddEditorForm />
        </Card>
      </div>
    </AppShell>
  );
}
