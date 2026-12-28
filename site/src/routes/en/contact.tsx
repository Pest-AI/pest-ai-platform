import { createFileRoute } from "@tanstack/react-router";
import { pageHead, breadcrumbLd } from "@/lib/seo";
import { offerById, type OfferId } from "@/lib/contact";
import { ContactPage } from "@/pages/ContactPage";

const TITLE = "Contact and demo | PEST AI, Saint-Louis, Senegal";
const DESCRIPTION =
  "Request a demonstration of PEST AI OS or propose a collaboration: the PEST AI team in Saint-Louis, Senegal, will reply by phone, email or WhatsApp.";

export const Route = createFileRoute("/en/contact")({
  validateSearch: (search: Record<string, unknown>): { motif?: "demo"; offre?: OfferId } => {
    const offer = offerById(typeof search["offre"] === "string" ? search["offre"] : undefined);
    if (offer) return { offre: offer.id };
    return search["motif"] === "demo" ? { motif: "demo" } : {};
  },
  head: () =>
    pageHead({
      path: "/en/contact",
      title: TITLE,
      description: DESCRIPTION,
      jsonLd: breadcrumbLd([{ name: "Contact", path: "/en/contact" }]),
    }),
  component: ContactRoute,
});

function ContactRoute() {
  const { motif, offre } = Route.useSearch();
  return <ContactPage motif={motif} offre={offre} />;
}
