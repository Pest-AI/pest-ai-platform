import { createFileRoute } from "@tanstack/react-router";
import { pageHead, breadcrumbLd } from "@/lib/seo";
import { fetchRemoteOffers } from "@/lib/remote-offers";
import { OffersPage } from "@/pages/OffresPage";

const TITLE = "Offres PEST AI : pilote, coopératives, ONG, agro-industrie";
const DESCRIPTION =
  "Tool (pilote), Bennoo (coopératives), Dimbali (ONG et programmes), Mbay (agro-industrie) et Kóolute (financement) : l'offre PEST AI adaptée à votre organisation.";

export const Route = createFileRoute("/offres")({
  // Lot 49 : les offres viennent de la console ; sans API, le site garde les siennes.
  loader: async () => ({ remote: await fetchRemoteOffers() }),
  head: () =>
    pageHead({
      path: "/offres",
      title: TITLE,
      description: DESCRIPTION,
      jsonLd: breadcrumbLd([{ name: "Offres", path: "/offres" }]),
    }),
  component: Page,
});

function Page() {
  const { remote } = Route.useLoaderData();
  return <OffersPage remote={remote} />;
}
