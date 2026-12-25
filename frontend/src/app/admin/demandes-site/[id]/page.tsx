import { Download, Mail, Phone } from "lucide-react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { ADMIN_NAV } from "@/lib/navigation";
import { formatDate } from "@/lib/spaces";
import { cn } from "@/lib/utils";
import { formatSize, kindInfo, statusInfo } from "@/lib/website-requests";

import { FollowUpForm } from "./follow-up-form";

export const metadata: Metadata = {
  title: "Demande du site · Console d'administration",
};

/** Réponses d'une candidature fournisseur affichées en clair (clé → libellé). */
const DETAIL_LABELS: Record<string, string> = {
  legalForm: "Forme juridique",
  agroZone: "Zone agroécologique",
  region: "Région",
  website: "Site internet",
  supplierType: "Type de fournisseur",
  productCategories: "Catégories de produits",
  brands: "Marques distribuées",
  targetCrops: "Cultures ciblées",
  coverageZones: "Zones couvertes",
  referenceCount: "Nombre de références",
  productsDescription: "Produits",
  availableDocuments: "Documents disponibles",
};

export default async function WebsiteRequestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const api = await getApi();
  const { data: me } = await api.GET("/api/v1/me/");
  if (!me) redirect("/connexion?erreur=session");
  if (!me.is_platform_admin) redirect("/espaces?erreur=acces");
  const { data: r, response } = await api.GET(
    "/api/v1/platform/website-requests/{id}/",
    {
      params: { path: { id } },
    },
  );
  if (response.status === 403) redirect("/espaces?erreur=acces");
  if (!r) notFound();

  const details = Object.entries(
    (r.details ?? {}) as Record<string, unknown>,
  ).filter(
    ([k, v]) =>
      DETAIL_LABELS[k] && v !== "" && !(Array.isArray(v) && v.length === 0),
  );
  const st = statusInfo(r.status);

  return (
    <AppShell
      nav={ADMIN_NAV}
      activeHref="/admin/demandes-site"
      workspace={{
        name: "Console d'administration",
        roleLabel: "Plateforme PEST AI",
        initials: "PA",
        dark: true,
      }}
      user={{
        firstName: me.first_name,
        lastName: me.last_name,
        roleLabel: "Super-admin",
      }}
      breadcrumbs={[
        "Console d'administration",
        "Demandes du site",
        r.full_name,
      ]}
      spaceLabel="Console Admin"
      search={null}
    >
      <PageHeader
        back={{ href: "/admin/demandes-site", label: "Demandes du site" }}
        context={`${kindInfo(r.kind).label} · reçue le ${formatDate(r.created_at)}`}
        title={r.full_name}
        description={r.organization || undefined}
      />

      <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-4">
          <Card className="rounded-2xl p-5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "rounded-full px-2.5 py-1 text-[12px] font-semibold",
                  st.tone,
                )}
              >
                {st.label}
              </span>
              {r.subject ? (
                <span className="text-[13px] text-muted">{r.subject}</span>
              ) : null}
            </div>
            <dl className="mt-4 grid gap-3 text-[14px] sm:grid-cols-2">
              <Info label="E-mail">
                <a
                  href={`mailto:${r.email}`}
                  className="inline-flex items-center gap-1.5 font-semibold text-forest hover:underline"
                >
                  <Mail className="size-4" aria-hidden /> {r.email}
                </a>
              </Info>
              {r.phone ? (
                <Info label="Téléphone">
                  <a
                    href={`tel:${r.phone.replace(/\s/g, "")}`}
                    className="inline-flex items-center gap-1.5 font-semibold text-forest hover:underline"
                  >
                    <Phone className="size-4" aria-hidden /> {r.phone}
                  </a>
                </Info>
              ) : null}
              {r.role ? <Info label="Fonction">{r.role}</Info> : null}
              {r.profile ? <Info label="Profil">{r.profile}</Info> : null}
              {r.source ? <Info label="Page d'origine">{r.source}</Info> : null}
              {r.consent_at ? (
                <Info label="Accord de confidentialité">
                  {formatDate(r.consent_at)}
                </Info>
              ) : null}
            </dl>
            {r.message ? (
              <div className="mt-5 rounded-xl bg-surface p-4 text-[14px] leading-relaxed whitespace-pre-line">
                {r.message}
              </div>
            ) : null}
          </Card>

          {details.length ? (
            <Card className="rounded-2xl p-5">
              <h2 className="font-display text-[15px] font-bold">
                Réponses de la candidature
              </h2>
              <dl className="mt-3 grid gap-3 text-[14px] sm:grid-cols-2">
                {details.map(([k, v]) => (
                  <Info key={k} label={DETAIL_LABELS[k] ?? k}>
                    {Array.isArray(v) ? v.join(", ") : String(v)}
                  </Info>
                ))}
              </dl>
            </Card>
          ) : null}

          {r.files.length ? (
            <Card className="rounded-2xl p-5">
              <h2 className="font-display text-[15px] font-bold">
                Documents joints
              </h2>
              <ul className="mt-3 space-y-2">
                {r.files.map((f) => (
                  <li key={f.id}>
                    <a
                      href={`/admin/demandes-site/${r.id}/fichiers/${f.id}`}
                      className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5 text-[14px] hover:bg-surface"
                    >
                      <Download className="size-4 text-forest" aria-hidden />
                      <span className="min-w-0 flex-1 truncate font-semibold">
                        {f.original_name}
                      </span>
                      <span className="text-[12px] text-muted">
                        {formatSize(f.size)}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>

        <Card className="h-fit rounded-2xl p-5">
          <h2 className="font-display text-[15px] font-bold">Suivi</h2>
          {r.handled_by_name ? (
            <p className="mt-1 text-[12px] text-muted">
              Dernier changement par {r.handled_by_name}
              {r.handled_at ? `, le ${formatDate(r.handled_at)}` : ""}
            </p>
          ) : null}
          <FollowUpForm
            key={`${r.status}-${r.handled_at ?? ""}-${r.internal_note.length}`}
            id={r.id}
            status={r.status}
            note={r.internal_note}
          />
        </Card>
      </div>
    </AppShell>
  );
}

function Info({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}
