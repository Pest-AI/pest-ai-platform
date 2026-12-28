import { createFileRoute } from "@tanstack/react-router";
import { pageHead, breadcrumbLd } from "@/lib/seo";
import { offerById, type OfferId } from "@/lib/contact";
import { ContactPage } from "@/pages/ContactPage";

const TITLE = "Contact and demo | PEST AI, Saint-Louis, Senegal";
const DESCRIPTION =
  "Request a demonstration of PEST AI OS or propose a collaboration: the PEST AI team in Saint-Louis, Senegal, will reply by phone, email or WhatsApp.";

export const Route = createFileRoute("/en/contact")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { motif?: "demo"; offre?: OfferId; email?: string } => {
    // Adresse saisie dans le haut de l'accueil : reprise telle quelle si elle a la forme d'un e-mail.
    const raw = typeof search["email"] === "string" ? search["email"].trim() : "";
    const email = raw.length <= 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw) ? raw : undefined;
    const offer = offerById(typeof search["offre"] === "string" ? search["offre"] : undefined);
    if (offer) return { offre: offer.id, ...(email ? { email } : {}) };
    return {
      ...(search["motif"] === "demo" ? { motif: "demo" as const } : {}),
      ...(email ? { email } : {}),
    };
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
  const { motif, offre, email } = Route.useSearch();
  return <ContactPage motif={motif} offre={offre} email={email} />;
}
