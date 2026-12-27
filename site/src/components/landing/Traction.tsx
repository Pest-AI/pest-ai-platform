import { PARTNERS } from "@/content/partners";
import { Counter, Eyebrow, Reveal } from "./shared";
import { FIGURES as F } from "@/content/figures";
import { bi, useI18n } from "@/i18n";

const FIGURES = [
  {
    to: F.parcels,
    prefix: "",
    suffix: "+",
    label: bi("parcelles agricoles intégrées", "farm plots registered"),
  },
  {
    to: F.hectares,
    prefix: "",
    suffix: "+",
    label: bi("hectares digitalisés", "hectares digitised"),
  },
  {
    to: F.yieldGainPercent,
    prefix: "+",
    suffix: " %",
    label: bi(
      "d'amélioration de rendement observée sur les exploitations accompagnées",
      "yield improvement observed on supported farms",
    ),
  },
];

export function Traction() {
  const { tr, t } = useI18n();
  return (
    <section id="traction" className="bg-mist py-20 md:py-28">
      <div className="mx-auto max-w-[88rem] px-5 md:px-10">
        <div>
          <Reveal className="mx-auto max-w-3xl text-center">
            <Eyebrow className="justify-center">{tr("Sur le terrain", "In the field")}</Eyebrow>
            <h2 className="mt-5 text-4xl leading-[1.05] md:text-6xl">
              {tr(
                "Une infrastructure née dans les champs, pas dans un laboratoire.",
                "Infrastructure born in the fields, not in a lab.",
              )}
            </h2>
            <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-ink-soft">
              {tr(
                "PEST AI se construit parcelle après parcelle, aux côtés des producteurs, à partir d'environnements agricoles réels et de l'expérience du terrain.",
                "PEST AI is built plot by plot, alongside farmers, from real farming environments and field experience.",
              )}
            </p>
          </Reveal>

          <div className="mt-14 grid divide-y divide-border border-y border-border md:mt-20 md:grid-cols-3 md:divide-x md:divide-y-0">
            {FIGURES.map((f, i) => (
              <Reveal key={t(f.label)} delay={i * 120} className="px-6 py-9 text-center md:py-12">
                <p className="font-display text-6xl font-medium tracking-[-0.05em] text-forest lg:text-7xl">
                  <Counter to={f.to} prefix={f.prefix} suffix={f.suffix} />
                </p>
                <p className="mx-auto mt-3 max-w-[16rem] text-lg leading-snug text-ink-soft">
                  {t(f.label)}
                </p>
              </Reveal>
            ))}
          </div>
        </div>

        <div className="mt-20">
          <p className="text-center text-sm font-medium text-ink-soft">
            {tr("Ils nous ont fait confiance", "They have trusted us")}
          </p>
          <div className="mask-fade-x mt-7 overflow-hidden">
            <div className="flex w-max animate-marquee items-center gap-14">
              {[...PARTNERS, ...PARTNERS].map((p, i) => (
                <img
                  key={`${p.name}-${i}`}
                  src={p.src}
                  alt={i < PARTNERS.length ? p.name : ""}
                  aria-hidden={i >= PARTNERS.length}
                  loading="lazy"
                  className={`h-10 w-auto object-contain ${p.wide ? "max-w-[13rem]" : "max-w-[9rem]"} mix-blend-multiply opacity-75 grayscale transition hover:opacity-100 hover:grayscale-0 md:h-12`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
