import heroAsset from "@/assets/site/hero_farmer_field.jpg.asset.json";
import { Eyebrow, Reveal } from "./shared";

export function Vision() {
  return (
    <section
      id="vision"
      className="relative isolate scroll-mt-16 overflow-hidden bg-forest-deep text-on-dark"
    >
      <img
        src={heroAsset.url}
        alt=""
        aria-hidden
        loading="lazy"
        className="absolute inset-0 -z-20 hidden h-full w-full object-cover object-[70%_center] md:block"
      />
      <img
        src={heroAsset.url}
        alt=""
        aria-hidden
        loading="lazy"
        className="h-56 w-full object-cover sm:h-72 md:hidden"
      />

      <div className="absolute inset-0 -z-10 bg-forest-deep/75" />
      <div className="absolute inset-0 -z-10 bg-hero-shade" />

      <div className="mx-auto max-w-[88rem] px-5 py-24 md:px-10 md:py-40">
        <Reveal className="mx-auto max-w-5xl text-center">
          <Eyebrow tone="light" className="justify-center">
            Notre vision
          </Eyebrow>
          <h2 className="mt-6 text-[2.4rem] leading-[1.05] md:text-6xl lg:text-7xl">
            Construire une intelligence agricole africaine basée sur{" "}
            <span className="text-sun">nos données, nos langues et nos réalités.</span>
          </h2>
          <p className="mx-auto mt-8 max-w-2xl text-lg leading-relaxed text-on-dark-soft md:text-xl">
            Nous croyons que l'avenir de l'agriculture africaine passe par une infrastructure
            d'intelligence construite à partir de ses propres territoires, de ses propres données et
            des réalités de ses producteurs.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
