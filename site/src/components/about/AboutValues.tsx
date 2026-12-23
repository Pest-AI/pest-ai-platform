import {
  Fingerprint,
  Languages,
  Microscope,
  ShieldCheck,
  Sprout,
  type LucideIcon,
} from "lucide-react";
import fieldAsset from "@/assets/site/field_team_farmer.jpg.asset.json";
import { cn } from "@/lib/utils";
import { Eyebrow, Reveal } from "@/components/landing/shared";

const VALUES: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Sprout,
    title: "Le terrain d'abord",
    text: "Nous mesurons notre réussite à notre utilité au champ, pas aux promesses. Chaque outil naît d'un besoin réel des producteurs.",
  },
  {
    icon: ShieldCheck,
    title: "La souveraineté des données",
    text: "Les données appartiennent aux producteurs et à leurs organisations. Elles ne sont jamais vendues.",
  },
  {
    icon: Languages,
    title: "L'inclusion par la langue",
    text: "Une information utile doit être comprise par tous, dans sa langue, même sans savoir lire.",
  },
  {
    icon: Microscope,
    title: "La rigueur scientifique",
    text: "Chaque modèle est validé par l'agronomie et confronté aux vrais cycles de culture.",
  },
  {
    icon: Fingerprint,
    title: "La confiance par la traçabilité",
    text: "Chaque parcelle, chaque intervention, chaque donnée est documentée et vérifiable.",
  },
];

const PRINCIPLES = [
  {
    title: "Observer",
    text: "Au contact des feuilles, des semis, des insectes et des agriculteurs. C'est là que naît la donnée utile.",
  },
  {
    title: "Valider",
    text: "Un modèle n'a de valeur que s'il est nourri par des données fiables, enrichi par le savoir paysan et éprouvé sur de vrais cycles agricoles.",
  },
  {
    title: "S'adapter",
    text: "Plutôt que d'imposer des modèles venus d'ailleurs, nous construisons une technologie qui s'adapte à notre géographie, à nos langues et à nos exploitations.",
  },
];

/** Core values + philosophy */
export function AboutValues() {
  return (
    <>
      <section id="valeurs" className="scroll-mt-16 bg-paper px-5 py-24 md:px-10 md:py-32">
        <div className="mx-auto max-w-[88rem]">
          <Reveal className="mx-auto max-w-3xl text-center">
            <Eyebrow className="justify-center">Nos valeurs</Eyebrow>
            <h2 className="mt-6 text-[2.4rem] leading-[1.05] md:text-6xl">
              Ce qui guide <span className="text-leaf">chacune de nos décisions.</span>
            </h2>
          </Reveal>

          <div className="mt-14 grid gap-3 md:grid-cols-2 md:gap-4 lg:grid-cols-3">
            {VALUES.map((v, i) => {
              const featured = i === 0;
              return (
                <Reveal
                  key={v.title}
                  delay={i * 80}
                  className={cn(
                    "group flex flex-col justify-between rounded-[1.75rem] p-7 transition-transform duration-500 hover:-translate-y-1 md:p-8",
                    featured
                      ? "bg-forest text-on-dark md:col-span-2 lg:col-span-1 lg:row-span-2"
                      : "bg-mist ring-1 ring-transparent hover:ring-leaf/30",
                  )}
                >
                  <span
                    className={cn(
                      "grid place-items-center rounded-2xl transition-colors duration-500",
                      featured
                        ? "h-14 w-14 bg-sun text-sun-foreground"
                        : "h-12 w-12 bg-leaf-soft text-leaf group-hover:bg-leaf group-hover:text-on-dark",
                    )}
                  >
                    <v.icon className={featured ? "h-6 w-6" : "h-5 w-5"} />
                  </span>
                  <div className={featured ? "mt-16 lg:mt-auto" : "mt-10"}>
                    <h3
                      className={cn(
                        "leading-[1.1]",
                        featured ? "text-3xl md:text-[2.6rem]" : "text-[1.45rem]",
                      )}
                    >
                      {v.title}
                    </h3>
                    <p
                      className={cn(
                        "mt-3 leading-relaxed",
                        featured ? "text-lg text-on-dark-soft" : "text-ink-soft",
                      )}
                    >
                      {v.text}
                    </p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      <section
        id="philosophie"
        className="relative isolate scroll-mt-16 overflow-hidden bg-forest-deep text-on-dark"
      >
        <img
          src={fieldAsset.url}
          alt=""
          aria-hidden
          loading="lazy"
          className="absolute inset-0 -z-20 hidden h-full w-full object-cover md:block"
        />
        <img
          src={fieldAsset.url}
          alt=""
          aria-hidden
          loading="lazy"
          className="h-56 w-full object-cover sm:h-72 md:hidden"
        />

        <div className="absolute inset-0 -z-10 bg-forest-deep/85" />
        <div className="absolute inset-0 -z-10 bg-hero-shade" />

        <div className="mx-auto max-w-[88rem] px-5 py-24 md:px-10 md:py-36">
          <Reveal className="mx-auto max-w-5xl text-center">
            <Eyebrow tone="light" className="justify-center">
              Notre philosophie
            </Eyebrow>
            <h2 className="mt-6 text-[2.3rem] leading-[1.06] md:text-6xl lg:text-[4.2rem]">
              L'intelligence agricole ne commence pas dans un algorithme.{" "}
              <span className="text-sun">Elle commence au ras du sol.</span>
            </h2>
          </Reveal>

          <div className="mx-auto mt-16 grid max-w-6xl gap-8 md:grid-cols-3 md:gap-10">
            {PRINCIPLES.map((p, i) => (
              <Reveal key={p.title} delay={i * 100} className="border-t border-line-dark pt-6">
                <p className="flex items-center gap-3 font-display text-2xl font-semibold tracking-tight">
                  <span className="h-2 w-2 rounded-full bg-sun" aria-hidden />
                  {p.title}
                </p>
                <p className="mt-3 leading-relaxed text-on-dark-soft">{p.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
