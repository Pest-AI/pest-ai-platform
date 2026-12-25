import type { Metadata } from "next";

import { AppShell, PageHeader } from "@/components/app-shell";
import { getEditorialFrame } from "@/lib/editorial-server";
import { isKind } from "@/lib/site-resources";

import { ResourceEditor } from "../editor";

export const metadata: Metadata = { title: "Nouvelle ressource · Console" };

export default async function NewResourcePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const kind = isKind(sp.type) ? sp.type : "blog";
  const { shell } = await getEditorialFrame();
  const title = kind === "news" ? "Nouvelle actualité" : "Nouvel article";
  return (
    <AppShell
      {...shell}
      activeHref="/admin/ressources"
      breadcrumbs={[shell.workspace.name, "Ressources du site", title]}
    >
      <PageHeader
        back={{ href: "/admin/ressources", label: "Ressources du site" }}
        title={title}
        description="Le brouillon reste visible seulement dans la console jusqu'à sa publication."
      />
      <ResourceEditor kind={kind} initial={null} />
    </AppShell>
  );
}
