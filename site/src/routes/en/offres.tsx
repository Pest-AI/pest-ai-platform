import { createFileRoute } from "@tanstack/react-router";
import { pageHead, breadcrumbLd } from "@/lib/seo";
import { OffersPage } from "@/pages/OffresPage";

const TITLE = "PEST AI plans: pilot, cooperatives, NGOs, agribusiness";
const DESCRIPTION =
  "Tool (pilot), Bennoo (cooperatives), Dimbali (NGOs and programmes), Mbay (agribusiness) and Kóolute (financing): the PEST AI plan that fits your organisation.";

export const Route = createFileRoute("/en/offres")({
  head: () =>
    pageHead({
      path: "/en/offres",
      title: TITLE,
      description: DESCRIPTION,
      jsonLd: breadcrumbLd([{ name: "Plans", path: "/en/offres" }], "en"),
    }),
  component: OffersPage,
});
