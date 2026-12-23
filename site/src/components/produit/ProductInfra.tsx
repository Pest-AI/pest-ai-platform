import {
  Brain,
  Fingerprint,
  Globe2,
  Link2,
  MapPinned,
  Route as RouteIcon,
  type LucideIcon,
} from "lucide-react";
import { Eyebrow, Reveal } from "@/components/landing/shared";

const POINTS: { icon: LucideIcon; text: string }[] = [
  { icon: Fingerprint, text: "Identité numérique des parcelles" },
  { icon: RouteIcon, text: "Traçabilité des données agricoles" },
  { icon: MapPinned, text: "Données satellitaires et géospatiales intégrées" },
  { icon: Brain, text: "Intelligence artificielle agricole" },
  { icon: Link2, text: "Interopérabilité et intégrations" },
  { icon: Globe2, text: "Pensée pour les réalités agricoles africaines" },
];

export function ProductInfra() {
  return (
    <section
      id="infrastructure"
      className="scroll-mt-20 bg-forest-deep px-5 py-20 text-on-dark md:px-10 md:py-32"
    >
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="mx-auto max-w-4xl text-center">
          <Eyebrow tone="light" className="justify-center">
            Infrastructure
          </Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.04] md:text-6xl">
            Une infrastructure <span className="text-sun">conçue pour évoluer.</span>
          </h2>
        </Reveal>
        <div className="mt-16 grid gap-px overflow-hidden rounded-[1.8rem] bg-line-dark sm:grid-cols-2 lg:grid-cols-3">
          {POINTS.map((p, i) => (
            <Reveal
              key={p.text}
              delay={i * 70}
              className="flex items-center gap-5 bg-forest-deep p-7 md:p-9"
            >
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-forest text-sun">
                <p.icon className="h-5 w-5" />
              </span>
              <p className="text-lg font-semibold leading-snug">{p.text}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
