import { GhostLink, PillLink } from "@/components/landing/shared";
import { Ecosystem } from "./Ecosystem";
import { useI18n } from "@/i18n";

/**
 * Haut de la page Produit : la promesse, puis les cinq outils de PEST AI OS réunis autour
 * d'une même base de données.
 */
export function ProductHero() {
  const { tr, lp } = useI18n();
  return (
    <section id="top" className="relative isolate overflow-hidden bg-forest-deep text-on-dark">
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 -z-10 h-[46rem] bg-hero-glow md:h-[52rem]"
      />
      <div className="mx-auto max-w-[88rem] px-5 pt-36 pb-16 md:px-10 md:pt-44 md:pb-24">
        <div className="text-center">
          <p className="glass-dark mx-auto inline-flex animate-rise items-center gap-2.5 rounded-full px-4 py-2 text-sm font-medium">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sun opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-sun" />
            </span>
            PEST AI OS
          </p>
          <h1
            className="mx-auto mt-8 max-w-6xl animate-rise text-[2.6rem] leading-[1.02] md:text-6xl lg:text-[4.4rem]"
            style={{ animationDelay: "120ms" }}
          >
            {tr("Du champ au rapport du bailleur,", "From the field to the donor report,")}
            <span className="block text-sun">
              {tr("une seule donnée, fiable.", "one reliable source of data.")}
            </span>
          </h1>
          <p
            className="mx-auto mt-8 max-w-3xl animate-rise text-lg leading-relaxed text-on-dark-soft md:text-xl"
            style={{ animationDelay: "240ms" }}
          >
            {tr(
              "Cinq outils sur une même plateforme : l'agent au champ, le producteur, la coopérative, l'agronome et l'ONG travaillent sur les mêmes parcelles, les mêmes cultures, les mêmes récoltes.",
              "Five tools on one platform: the field agent, the farmer, the cooperative, the agronomist and the NGO all work on the same plots, the same crops, the same harvests.",
            )}
          </p>
          <div
            className="mt-10 flex animate-rise flex-col items-center justify-center gap-3 sm:flex-row"
            style={{ animationDelay: "320ms" }}
          >
            <PillLink href="#espaces" tone="light">
              {tr("Découvrir les cinq outils", "Discover the five tools")}
            </PillLink>
            <GhostLink href={lp("/contact?motif=demo")} tone="light">
              {tr("Demander une démonstration", "Request a demonstration")}
            </GhostLink>
          </div>
        </div>

        {/* Les cinq outils autour d'une même base */}
        <div className="mt-16 animate-rise md:mt-20" style={{ animationDelay: "420ms" }}>
          <Ecosystem />
        </div>
      </div>
    </section>
  );
}
