import { Brain, Cloud, Fingerprint, Radar, type LucideIcon } from "lucide-react";
import faryLogo from "@/assets/brand/fary_tts_logo.png.asset.json";
import { Eyebrow, Reveal } from "@/components/landing/shared";

const STACK: { icon: LucideIcon; name: string; role: string }[] = [
  { icon: Radar, name: "AgroShield", role: "Observer le terrain" },
  { icon: Fingerprint, name: "AgroID", role: "Identifier chaque parcelle" },
  { icon: Cloud, name: "PEST AI Cloud", role: "Réunir les données" },
  { icon: Brain, name: "PEST AI OS", role: "Décider au bon moment" },
];

/** Technology stack with Fary TTS featured */
export function AboutTech() {
  return (
    <section id="technologies" className="scroll-mt-16 bg-paper px-5 py-24 md:px-10 md:py-32">
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="mx-auto max-w-3xl text-center">
          <Eyebrow className="justify-center">Nos technologies</Eyebrow>
          <h2 className="mt-6 text-[2.4rem] leading-[1.05] md:text-6xl">
            Cinq briques. <span className="text-leaf">Une seule intelligence.</span>
          </h2>
        </Reveal>

        <div className="mt-14 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <Reveal className="relative overflow-hidden rounded-[2rem] bg-forest p-8 text-on-dark md:p-12">
            <div
              aria-hidden
              className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-leaf/30 blur-3xl"
            />
            <div className="relative grid items-center gap-8 md:grid-cols-[1fr_auto]">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-sun">
                  Fary TTS
                </p>
                <h3 className="mt-4 text-3xl leading-[1.1] md:text-[2.6rem]">
                  La voix de PEST AI, dans la langue de chaque producteur.
                </h3>
                <p className="mt-5 max-w-lg text-lg leading-relaxed text-on-dark-soft">
                  Alertes, météo et conseils transmis en messages vocaux clairs, en wolof, pulaar,
                  sérère, mandingue et français, même pour ceux qui ne lisent pas.
                </p>
              </div>
              <img
                src={faryLogo.url}
                alt="Fary, la mascotte de Fary TTS"
                width={240}
                height={240}
                loading="lazy"
                className="mx-auto h-44 w-44 object-contain drop-shadow-2xl md:h-60 md:w-60"
              />
            </div>
          </Reveal>

          <div className="grid gap-3 sm:grid-cols-2">
            {STACK.map((s, i) => (
              <Reveal
                key={s.name}
                delay={i * 80}
                className="flex flex-col justify-between rounded-[1.6rem] bg-mist p-6 ring-1 ring-border"
              >
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-leaf-soft text-leaf">
                  <s.icon className="h-5 w-5" />
                </span>
                <div className="mt-8">
                  <h3 className="text-xl">{s.name}</h3>
                  <p className="mt-1 text-ink-soft">{s.role}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
