import { createFileRoute } from "@tanstack/react-router";
import { pageHead, breadcrumbLd } from "@/lib/seo";
import { fetchRemoteOffers } from "@/lib/remote-offers";
import { OffersPage } from "@/pages/OffresPage";

const TITLE = "PEST AI plans: pilot, cooperatives, NGOs, agribusiness";
const DESCRIPTION =
  "Tool (pilot), Bennoo (cooperatives), Dimbali (NGOs and programmes), Mbay (agribusiness) and Kóolute (financing): the PEST AI plan that fits your organisation.";

export const Route = createFileRoute("/en/offres")({
  // Lot 49 : les offres viennent de la console ; sans API, le site garde les siennes.
  loader: async () => ({ remote: await fetchRemoteOffers() }),
  head: () =>
    pageHead({
      path: "/en/offres",
      title: TITLE,
      description: DESCRIPTION,
      jsonLd: breadcrumbLd([{ name: "Plans", path: "/en/offres" }], "en"),
    }),
  component: Page,
});

function Page() {
  const { remote } = Route.useLoaderData();
  return <OffersPage remote={remote} />;
}
