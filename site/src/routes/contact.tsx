import { createFileRoute } from "@tanstack/react-router";
import { pageHead, breadcrumbLd } from "@/lib/seo";
import { offerById, type OfferId } from "@/lib/contact";
import { ContactPage } from "@/pages/ContactPage";

const TITLE = "Contact et démonstration PEST AI | Saint-Louis, Sénégal";
const DESCRIPTION =
  "Demandez une démonstration de PEST AI OS ou proposez une collaboration : l'équipe PEST AI, à Saint-Louis au Sénégal, vous répond par téléphone, e-mail ou WhatsApp.";

export const Route = createFileRoute("/contact")({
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
      path: "/contact",
      title: TITLE,
      description: DESCRIPTION,
      jsonLd: breadcrumbLd([{ name: "Contact", path: "/contact" }]),
    }),
  component: ContactRoute,
});

function ContactRoute() {
  const { motif, offre, email } = Route.useSearch();
  return <ContactPage motif={motif} offre={offre} email={email} />;
}
