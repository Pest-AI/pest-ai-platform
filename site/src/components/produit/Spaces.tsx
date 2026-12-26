import { Check, KeyRound, ShieldCheck } from "lucide-react";
import { Eyebrow, Reveal } from "@/components/landing/shared";
import { cn } from "@/lib/utils";
import { Laptop, PhoneGroup } from "./Devices";
import { SPACES } from "./spaces";

/** Page Produit : les cinq outils, un par un, avec leurs vrais écrans. */
export function Spaces() {
  return (
    <section id="espaces" className="scroll-mt-24 bg-paper px-5 py-20 md:px-10 md:py-28">
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="mx-auto max-w-3xl text-center">
          <Eyebrow className="justify-center">Les cinq outils</Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.05] md:text-6xl">
            Chacun son outil, une seule base de données.
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-ink-soft">
            Deux applications mobiles pour le terrain, trois espaces web pour piloter, conseiller et
            rendre compte. Chacun ne voit que ce que son rôle autorise.
          </p>
        </Reveal>

        <div className="mt-16 space-y-6 md:mt-20">
          {SPACES.map((s, i) => {
            const flip = i % 2 === 1;
            return (
              <Reveal
                key={s.id}
                as="article"
                className="scroll-mt-28 overflow-hidden rounded-[2rem] bg-mist/70 ring-1 ring-border"
              >
                <div
                  id={s.id}
                  className={cn(
                    "grid scroll-mt-28 items-center gap-8 p-6 md:p-10 lg:grid-cols-2 lg:gap-14",
                  )}
                >
                  <div className={cn(flip && "lg:order-2")}>
                    <p className="flex items-center gap-2.5 text-sm font-semibold text-leaf">
                      <span className="grid size-9 place-items-center rounded-full bg-forest text-on-dark">
                        <s.icon className="size-4" aria-hidden />
                      </span>
                      {s.audience}
                    </p>
                    <h3 className="mt-5 text-3xl leading-tight md:text-4xl">{s.title}</h3>
                    <p className="mt-4 text-lg leading-relaxed text-ink-soft">{s.lead}</p>
                    <ul className="mt-7 space-y-3.5">
                      {s.features.map((f) => (
                        <li key={f} className="flex gap-3 leading-snug">
                          <Check className="mt-0.5 size-5 shrink-0 text-leaf" aria-hidden />
                          <span className="text-ink-soft">{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className={cn("min-w-0", flip && "lg:order-1")}>
                    {s.device === "laptop" ? (
                      <div className="relative pb-10">
                        <Laptop screen={s.screens[0]!} />
                        {s.screens[1] && (
                          <Laptop
                            screen={s.screens[1]}
                            className="absolute right-0 -bottom-2 w-[48%] drop-shadow-2xl md:-right-4"
                          />
                        )}
                      </div>
                    ) : (
                      <PhoneGroup screens={s.screens} className="max-w-[30rem]" />
                    )}
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>

        <Reveal className="mt-6 flex flex-col gap-5 rounded-[2rem] bg-forest-deep p-6 text-on-dark md:flex-row md:items-center md:p-10">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-sun text-sun-foreground">
            <KeyRound className="size-5" aria-hidden />
          </span>
          <div className="flex-1">
            <h3 className="text-2xl">
              Et la console PEST AI, pour l'équipe qui opère la plateforme
            </h3>
            <p className="mt-2 leading-relaxed text-on-dark-soft">
              Ouverture des coopératives et des programmes en pages guidées, affectation des agents
              et des agronomes, contrats et offres, consommation et coûts, journal d'audit. Accès
              protégé par une double authentification.
            </p>
          </div>
          <span className="flex items-center gap-2 text-sm font-semibold text-sun">
            <ShieldCheck className="size-4" aria-hidden /> Réservée à l'équipe PEST AI
          </span>
        </Reveal>
      </div>
    </section>
  );
}
