import { Nav } from "@/components/landing/Nav";
import { KeyFacts } from "@/components/landing/KeyFacts";
import { FIGURES, fmt } from "@/content/figures";
import { FinalCta, Footer } from "@/components/landing/FinalCta";
import { ProductHero } from "@/components/produit/ProductHero";
import { ProductComponents } from "@/components/produit/ProductComponents";
import { DataJourney } from "@/components/produit/DataJourney";
import { Trust } from "@/components/produit/Trust";
import { Innovation } from "@/components/landing/Innovation";
import { Spaces } from "@/components/produit/Spaces";
import { AgroIdValue } from "@/components/produit/AgroIdValue";
import { Deployment } from "@/components/produit/Deployment";
import { bi, useI18n } from "@/i18n";

/** Page Produit, en français (/produit) et en anglais (/en/produit). */
export function ProduitPage() {
  const { tr, locale } = useI18n();
  const num = (n: number) => (locale === "en" ? n.toLocaleString("en-US") : fmt(n));
  return (
    <main className="overflow-x-clip">
      <Nav />
      <ProductHero />
      <KeyFacts
        eyebrow={tr("PEST AI OS en repères", "PEST AI OS in figures")}
        quote={tr(
          "Une seule plateforme pour enregistrer, suivre et rendre compte, du champ au bailleur.",
          "One platform to record, track and report, from the field to the donor.",
        )}
        facts={[
          {
            value: `${num(FIGURES.parcels)}+`,
            label: tr("parcelles intégrées", "plots registered"),
          },
          {
            value: `${num(FIGURES.hectares)}+`,
            label: tr("hectares digitalisés", "hectares digitised"),
          },
          {
            value: tr("Hors réseau", "Offline"),
            label: tr(
              "l'application terrain fonctionne sans connexion",
              "the field app works without a connection",
            ),
          },
          {
            value: "PDF · Excel",
            label: tr("rapports bailleurs prêts à envoyer", "donor reports ready to send"),
          },
        ]}
      />
      <DataJourney />
      <Spaces />
      <Innovation />
      <AgroIdValue />
      <Trust />
      <Deployment />
      <ProductComponents />
      <FinalCta
        title={bi(
          "Construisons une agriculture mieux documentée et plus intelligente.",
          "Let's build better-documented, smarter agriculture.",
        )}
      />
      <Footer />
    </main>
  );
}
