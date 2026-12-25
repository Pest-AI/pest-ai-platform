import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { getEditorialFrame } from "@/lib/editorial-server";
import { kindInfo } from "@/lib/site-resources";

import { ResourceEditor } from "../editor";

export const metadata: Metadata = { title: "Ressource · Console" };

const UUID = /^[0-9a-f-]{36}$/;

export default async function ResourcePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const { api, shell } = await getEditorialFrame();
  const { data } = await api.GET("/api/v1/editorial/resources/{id}/", {
    params: { path: { id } },
  });
  if (!data) notFound();
  return (
    <AppShell
      {...shell}
      activeHref="/admin/ressources"
      breadcrumbs={[shell.workspace.name, "Ressources du site", kindInfo(data.kind).label]}
    >
      <PageHeader
        back={{ href: "/admin/ressources", label: "Ressources du site" }}
        title={data.title}
        description={`${kindInfo(data.kind).label} · ${data.category}`}
      />
      <ResourceEditor key={data.id} kind={data.kind} initial={data} />
    </AppShell>
  );
}
