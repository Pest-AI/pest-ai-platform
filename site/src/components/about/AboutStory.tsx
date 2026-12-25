import { Compass, Target } from "lucide-react";
import { Eyebrow, Reveal } from "@/components/landing/shared";

const BLOCKS = ["AgroID", "AgroShield", "PEST AI Cloud", "PEST AI OS", "Fary TTS"];

/** Positioning + mission & vision */
export function AboutStory() {
  return (
    <>
      <section id="positionnement" className="scroll-mt-16 bg-mist px-5 py-24 md:px-10 md:py-32">
        <div className="mx-auto max-w-[88rem]">
          <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
            <Reveal className="lg:sticky lg:top-32 lg:self-start">
              <Eyebrow>Ce que nous sommes</Eyebrow>
              <h2 className="mt-6 text-[2.4rem] leading-[1.05] md:text-6xl">
                Pas une application de plus. <span className="text-leaf">Une infrastructure.</span>
              </h2>
              <ul className="mt-10 flex flex-wrap gap-2">
                {BLOCKS.map((b) => (
                  <li
                    key={b}
                    className="rounded-full bg-paper px-4 py-2 text-sm font-semibold text-forest ring-1 ring-border"
                  >
                    {b}
                  </li>
                ))}
              </ul>
            </Reveal>

            <div className="space-y-4">
              <Reveal className="relative overflow-hidden rounded-[2rem] bg-paper p-8 ring-1 ring-border md:p-12">
                <span
                  aria-hidden
                  className="absolute left-0 top-10 h-16 w-1 rounded-r-full bg-leaf"
                />
                <p className="text-xl leading-relaxed text-forest md:text-2xl md:leading-[1.5]">
                  Notre ambition ne se limite pas à développer une énième application pour
                  l'agriculture. Nous construisons une infrastructure d'intelligence agricole
                  durable et ouverte, capable de réunir les savoirs agronomiques et de servir de
                  base commune à tout l'écosystème : pensée d'abord pour le Sénégal, puis pour
                  l'ensemble de l'Afrique de l'Ouest.
                </p>
              </Reveal>
              <Reveal delay={100} className="rounded-[2rem] bg-forest p-8 text-on-dark md:p-12">
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-sun">
                  Écosystème Ecliptix
                </p>
                <p className="mt-4 text-lg leading-relaxed text-on-dark-soft">
                  Au sein de l'écosystème Ecliptix, PEST AI est le pôle AgriTech et d'intelligence
                  agricole. Il s'appuie sur la rigueur d'ingénierie et l'expertise en données
                  d'Ecliptix, tout en gardant sa propre identité et sa vocation : servir les
                  producteurs.
                </p>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      <section id="mission" className="scroll-mt-16 bg-paper px-3 py-3 md:px-6 md:py-6">
        <div className="mx-auto grid max-w-[90rem] gap-3 md:gap-4 lg:grid-cols-2">
          <Reveal className="relative flex min-h-[30rem] flex-col justify-between overflow-hidden rounded-[2.5rem] bg-ink-leaf p-8 text-on-dark md:p-14">
            <div className="flex items-center justify-between">
              <Eyebrow tone="light">Notre mission</Eyebrow>
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-sun text-sun-foreground">
                <Target className="h-6 w-6" />
              </span>
            </div>
            <div className="mt-16">
              <h3 className="text-3xl leading-[1.08] md:text-5xl">
                Mettre une information agricole fiable entre les mains de ceux qui produisent.
              </h3>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-on-dark-soft">
                Chaque jour, nous équipons producteurs et techniciens d'informations vérifiables :
                détection précoce du manque d'eau, identification des maladies et ravageurs, suivi
                des cycles de culture et traçabilité des interventions. Sans exiger la moindre
                compétence informatique.
              </p>
            </div>
          </Reveal>

          <Reveal
            delay={120}
            className="relative flex min-h-[30rem] flex-col justify-between overflow-hidden rounded-[2.5rem] bg-sun p-8 text-sun-foreground md:p-14"
          >
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-3 text-[0.95rem] font-medium">
                <span className="h-[3px] w-5 rounded-full bg-sun-foreground" aria-hidden />
                Notre vision
              </p>
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-forest text-on-dark">
                <Compass className="h-6 w-6" />
              </span>
            </div>
            <div className="mt-16">
              <h3 className="text-3xl leading-[1.08] md:text-5xl">
                Une intelligence agricole africaine, basée sur nos données, nos langues et nos
                réalités.
              </h3>
              <p className="mt-6 max-w-xl text-lg leading-relaxed">
                Demain, cette infrastructure fournira aux acteurs publics, scientifiques et privés
                les indicateurs de référence pour éclairer les politiques agricoles et renforcer la
                souveraineté alimentaire de la région.
              </p>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
