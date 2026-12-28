import { Check } from "lucide-react";
import { Eyebrow, Reveal } from "@/components/landing/shared";
import { cn } from "@/lib/utils";
import { Laptop, PhoneGroup } from "./Devices";
import { SPACES, SPACES_EN } from "./spaces";
import { useDict, useI18n } from "@/i18n";

/** Page Produit : les cinq outils, un par un, avec leurs vrais écrans. */
export function Spaces() {
  const { tr } = useI18n();
  const L = useDict(SPACES_EN);
  return (
    <section id="espaces" className="scroll-mt-24 bg-paper px-5 py-20 md:px-10 md:py-28">
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="mx-auto max-w-3xl text-center">
          <Eyebrow className="justify-center">{tr("Les cinq outils", "The five tools")}</Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.05] md:text-6xl">
            {tr(
              "Chacun son outil, une seule base de données.",
              "A tool for each role, one single database.",
            )}
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-ink-soft">
            {tr(
              "Deux applications mobiles pour le terrain, trois espaces web pour piloter, conseiller et rendre compte. Chacun ne voit que ce que son rôle autorise.",
              "Two mobile apps for the field, three web workspaces to manage, advise and report. Everyone only sees what their role allows.",
            )}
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
                      {L(s.audience)}
                    </p>
                    <h3 className="mt-5 text-3xl leading-tight md:text-4xl">{L(s.title)}</h3>
                    <p className="mt-4 text-lg leading-relaxed text-ink-soft">{L(s.lead)}</p>
                    <ul className="mt-7 space-y-3.5">
                      {s.features.map((f) => (
                        <li key={f} className="flex gap-3 leading-snug">
                          <Check className="mt-0.5 size-5 shrink-0 text-leaf" aria-hidden />
                          <span className="text-ink-soft">{L(f)}</span>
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
      </div>
    </section>
  );
}
