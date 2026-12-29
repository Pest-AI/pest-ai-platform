import { Phone, Sprout, UsersRound, Venus } from "lucide-react";
import type { Metadata } from "next";
import type * as React from "react";
import { redirect } from "next/navigation";

import { AppShell, PageHeader, Stat, StatRow } from "@/components/app-shell";
import { Alert } from "@/components/ui/alert";
import { currentWorkspace, getApi } from "@/lib/api/client";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { ORGANIZATION_TYPE_LABELS, organizationInitials, primaryRoleLabel } from "@/lib/spaces";

import { CreateProducerDialog } from "./producer-dialogs";
import { ProducersClient } from "./producers-client";

type Opened = { context: string; title: string; description?: string; node: React.ReactNode };

export const metadata: Metadata = { title: "Producteurs" };

/** Garde une valeur de l'adresse seulement si elle fait partie des choix connus. */
function pick(value: string | undefined, allowed: readonly string[]): string | undefined {
  return value && allowed.includes(value) ? value : undefined;
}

export default async function ProducersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  // Lot 39 : un formulaire s'ouvre en page entière (?formulaire=…).
  // Lire les paramètres une seule fois : ils contiennent les filtres et le formulaire éventuel.
  const params = await searchParams;
  const formulaire = params.formulaire ?? "";

  const workspace = await currentWorkspace();
  if (!workspace) redirect("/espaces");
  
  const api = await getApi();
  const header = { "X-Workspace": workspace };
  
  const [{ data: me }, orgResult, contextResult] = await Promise.all([
    api.GET("/api/v1/me/"),
    api.GET("/api/v1/organization/", { params: { header } }),
    api.GET("/api/v1/workspace/", { headers: header }),
  ]);
  if (!me) redirect("/connexion?erreur=session");
  if (!orgResult.data) redirect("/espaces?erreur=acces");

  const org = orgResult.data;
  const roles = me.memberships.find((m) => m.workspace === workspace)?.roles ?? [];
  const permissions = new Set(contextResult.data?.permissions ?? []);
  const canView = permissions.has("producers.view");
  const canCreate = permissions.has("producers.create");

  //lire et valider les filtres de l'adresse avant la requete
  const q = (params.q ?? "").trim().slice(0, 80)
  const status = pick(params.statut, ["active", "inactive"]);
  const relationship = pick(params.relation, ["member", "beneficiary", "client"]);
  const sex = pick(params.sexe, ["female", "male"]);
  const requestedPage = Number(params.page);
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;

  //Charger uniquement la page demandée depuis l'API
  const listResult = canView
    ? await api.GET("/api/v1/producers/", {
        params: {
          header,
          query: {
            q: q || undefined,
            status: status as "active" | "inactive" | undefined,
            relationship: relationship as "member" | "beneficiary" | "client" | undefined,
            sex: sex as "female" | "male" | undefined,
            page,
          },
        }, 
    })
    : null;
 
  const producers = listResult?.data?.results ?? [];
  const total = listResult?.data?.count ?? producers.length;
  
  // Les statistiques calculées sur une seule page ne sont exactes que si elle contient tout le résultat.
  const complete = producers.length >= total;

  // Numero d'adhérent suggéré uniquement si la création est autorisée
  const proposedNumber = canCreate
    ? (await api.GET("/api/v1/producers/membership-number/", 
      {
        params: { header }
      }
    )).data?.proposed : undefined;

  const reachable = producers.filter((p) => p.phone_number).length;
  const women = producers.filter((p) => p.sex === "female").length;
  const monthAgo = new Date();
  monthAgo.setDate(monthAgo.getDate() - 30);
  const recent = producers.filter((p) => p.assignment && new Date(p.assignment.start_date) >= monthAgo).length;

  const typeLabel = ORGANIZATION_TYPE_LABELS[org.organization_type] ?? org.organization_type;

  const opened: Opened | null =
    formulaire === "nouveau" && canView && canCreate
      ? {
          context: "Producteurs",
          title: "Nouveau producteur",
          description: "Les informations du registre de la coopérative. Le numéro de membre est proposé.",
          node: <CreateProducerDialog proposedNumber={proposedNumber} page={{ back: "/producteurs" }} />,
        }
      : null;

  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/producteurs"
      workspace={{ name: org.short_name || org.name, roleLabel: typeLabel, initials: organizationInitials(org.name) }}
      user={{ firstName: me.first_name, lastName: me.last_name, roleLabel: primaryRoleLabel(roles) }}
      breadcrumbs={[org.short_name || org.name, "Producteurs"]}
    >
      {opened ? (
        <>
          <PageHeader context={opened.context} title={opened.title} description={opened.description} />
          {opened.node}
        </>
      ) : (
        <>
          <PageHeader
            context={`${org.name} · ${typeLabel}`}
            title="Producteurs"
            description="Les profils des producteurs et leurs rattachements à votre organisation."
            actions={
              canView && canCreate ? (
                <CreateProducerDialog proposedNumber={proposedNumber} href="/producteurs?formulaire=nouveau" />
              ) : undefined
            }
          />

          {/* Message affiché après le retrait d'un producteur */}
          {params.retire ? (
            <Alert tone="info" className="mt-5">
              Le producteur a été retiré du registre. Son historique est conservé.
            </Alert>
          ) : null}

          {!canView ? (
            <Alert tone="info" className="mt-6">
              Le registre des producteurs n&apos;est pas accessible avec votre rôle.
            </Alert>
          ) : (
            <>
              <StatRow>
                <Stat
                  label="Producteurs enregistrés"
                  icon={UsersRound}
                  value={String(total)}
                  hint="rattachés à votre organisation"
                />
                <Stat
                  label="Femmes"
                  icon={Venus}
                  iconTone="gold"
                  value={complete ? String(women) : "—"}
                  valueTone="warning"
                  hint={complete && total ? `${Math.round((women / total) * 100)} % de l'effectif` : undefined}
                  hintTone="warning"
                />
                <Stat
                  label="Joignables"
                  icon={Phone}
                  value={complete ? String(reachable) : "—"}
                  valueTone="success"
                  hint={complete ? "avec un téléphone" : undefined}
                  hintTone="success"
                />
                <Stat label="Nouveaux" icon={Sprout} value={complete ? String(recent) : "—"} hint="30 derniers jours" />
              </StatRow>
              {!complete && total > 0 ? (
                <Alert tone="info" className="mt-5">
                  Seuls les {producers.length} premiers producteurs sur {total} sont affichés et filtrables ici.
                </Alert>
              ) : null}
              {/* Liste filtrée uniquement côté client */}
              <ProducersClient
                producers={producers}
                canCreate={canCreate}
                proposedNumber={proposedNumber}
                initial={{
                  q: params.q?.trim() || undefined,
                  status: pick(params.statut, ["active", "inactive"]),
                  relationship: pick(params.relation, ["member", "beneficiary", "client"]),
                  sex: pick(params.sexe, ["female", "male"]),
                  view: params.vue === "cartes" ? "cartes" : undefined,
                }}
              />
            </>
          )}
        </>
      )}
    </AppShell>
  );
}
