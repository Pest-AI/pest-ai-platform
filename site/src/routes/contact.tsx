import { createFileRoute } from "@tanstack/react-router";
import { pageHead, breadcrumbLd } from "@/lib/seo";
import { offerById, type OfferId } from "@/lib/contact";
import { ContactPage } from "@/pages/ContactPage";

const TITLE = "Contact et démonstration PEST AI | Saint-Louis, Sénégal";
const DESCRIPTION =
  "Demandez une démonstration de PEST AI OS ou proposez une collaboration : l'équipe PEST AI, à Saint-Louis au Sénégal, vous répond par téléphone, e-mail ou WhatsApp.";

export const Route = createFileRoute("/contact")({
  validateSearch: (search: Record<string, unknown>): { motif?: "demo"; offre?: OfferId } => {
    const offer = offerById(typeof search["offre"] === "string" ? search["offre"] : undefined);
    if (offer) return { offre: offer.id };
    return search["motif"] === "demo" ? { motif: "demo" } : {};
  },
  head: () =>
    pageHead({
      path: "/contact",
      title: TITLE,
      description: DESCRIPTION,
      jsonLd: breadcrumbLd([{ name: "Contact", path: "/contact" }]),
    }),
  component: ContactRoute,
});

function ContactRoute() {
  const { motif, offre } = Route.useSearch();
  return <ContactPage motif={motif} offre={offre} />;
}
