import { MapPin } from "lucide-react";
import fieldAsset from "@/assets/site/field_team_farmer.jpg.asset.json";
import { Counter, Eyebrow, Reveal } from "@/components/landing/shared";

const METRICS = [
  {
    to: 37,
    prefix: "+",
    suffix: " %",
    label: "d'amélioration de rendement observée",
    note: "sur les exploitations accompagnées",
  },
  {
    to: 1964,
    prefix: "",
    suffix: "+",
    label: "parcelles agricoles intégrées",
    note: "chacune avec son identité AgroID",
  },
  {
    to: 2370,
    prefix: "",
    suffix: "+",
    label: "hectares digitalisés",
    note: "suivis à partir du terrain",
  },
];

export function SolutionsImpact() {
  return (
    <section id="impact-terrain" className="scroll-mt-20 bg-paper px-5 py-20 md:px-10 md:py-32">
      <div className="mx-auto grid max-w-[88rem] gap-12 lg:grid-cols-[1fr_1.1fr] lg:items-stretch lg:gap-20">
        <Reveal className="relative min-h-[24rem] overflow-hidden rounded-[2rem] bg-mist">
          <img
            src={fieldAsset.url}
            alt="L'équipe PEST AI avec un producteur dans sa parcelle"
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div
            aria-hidden
            className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-forest-deep/85 to-transparent"
          />
          <p className="absolute right-6 bottom-6 left-6 font-display text-2xl leading-tight font-semibold text-on-dark md:text-3xl">
            Des résultats observés au champ, aux côtés des producteurs.
          </p>
        </Reveal>

        <div className="flex flex-col justify-center">
          <Reveal>
            <Eyebrow>Impact terrain</Eyebrow>
            <h2 className="mt-5 text-4xl leading-[1.04] md:text-6xl">
              Une expérience réelle, <span className="text-leaf">pas une promesse.</span>
            </h2>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-soft">
              Ces chiffres viennent de nos déploiements au Sénégal. Ils mesurent un travail mené
              parcelle après parcelle, avec les producteurs et leurs organisations.
            </p>
          </Reveal>

          <dl className="mt-10 divide-y divide-border border-y border-border">
            {METRICS.map((m, i) => (
              <Reveal
                key={m.label}
                delay={i * 110}
                className="grid items-baseline gap-2 py-6 sm:grid-cols-[13rem_1fr] sm:gap-8"
              >
                <dt className="font-display text-5xl font-medium tracking-[-0.05em] text-forest md:text-6xl">
                  <Counter to={m.to} prefix={m.prefix} suffix={m.suffix} />
                </dt>
                <dd>
                  <p className="text-lg font-semibold text-forest">{m.label}</p>
                  <p className="mt-0.5 text-ink-soft">{m.note}</p>
                </dd>
              </Reveal>
            ))}
          </dl>

          <p className="mt-6 flex items-center gap-2 text-sm font-medium text-ink-soft">
            <MapPin className="h-4 w-4 text-leaf" /> Données issues du terrain au Sénégal
          </p>
        </div>
      </div>
    </section>
  );
}
