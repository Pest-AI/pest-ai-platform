import type { ReactNode } from "react";
import { Check, Fingerprint, Languages, MapPinned, Minus, ShieldCheck } from "lucide-react";
import farmerAsset from "@/assets/site/hero_farmer_field.jpg.asset.json";
import cooperative from "@/assets/cooperative-clean.jpg";
import institutions from "@/assets/solutions-institutions-field.jpg";
import finance from "@/assets/solutions-finance-farmer.jpg";
import { cn } from "@/lib/utils";
import { Eyebrow, Reveal } from "@/components/landing/shared";

type Tone = "light" | "dark";

function Challenges({ items, tone = "light" }: { items: string[]; tone?: Tone }) {
  return (
    <div>
      <p
        className={cn(
          "text-sm font-semibold",
          tone === "dark" ? "text-on-dark-soft" : "text-ink-soft",
        )}
      >
        Le défi
      </p>
      <ul className="mt-3 space-y-2.5">
        {items.map((c) => (
          <li
            key={c}
            className={cn(
              "flex items-start gap-3 leading-snug",
              tone === "dark" ? "text-on-dark-soft" : "text-ink-soft",
            )}
          >
            <Minus
              className={cn("mt-0.5 h-4 w-4 shrink-0", tone === "dark" ? "text-sun" : "text-leaf")}
            />
            {c}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Values({ items, tone = "light" }: { items: string[]; tone?: Tone }) {
  return (
    <div>
      <p className={cn("text-sm font-semibold", tone === "dark" ? "text-sun" : "text-leaf")}>
        Ce que PEST AI apporte
      </p>
      <ul
        className={cn(
          "mt-3 divide-y border-y",
          tone === "dark" ? "divide-line-dark border-line-dark" : "divide-border border-border",
        )}
      >
        {items.map((v) => (
          <li key={v} className="flex items-start gap-3.5 py-3.5 text-[1.05rem] leading-snug">
            <span
              className={cn(
                "mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full",
                tone === "dark" ? "bg-sun text-sun-foreground" : "bg-leaf text-on-dark",
              )}
            >
              <Check className="h-3.5 w-3.5" />
            </span>
            {v}
          </li>
        ))}
      </ul>
    </div>
  );
}

function AudienceHeading({
  label,
  title,
  tone = "light",
}: {
  label: string;
  title: ReactNode;
  tone?: Tone;
}) {
  return (
    <>
      <Eyebrow tone={tone === "dark" ? "light" : "dark"}>{label}</Eyebrow>
      <h3 className="mt-5 text-[2.2rem] leading-[1.05] md:text-5xl">{title}</h3>
    </>
  );
}

/** Farmers — portrait photo left, story right */
function Farmers() {
  return (
    <section id="producteurs" className="scroll-mt-24 bg-paper px-5 py-20 md:px-10 md:py-28">
      <div className="mx-auto grid max-w-[88rem] items-center gap-10 lg:grid-cols-2 lg:gap-20">
        <Reveal className="relative">
          <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] bg-mist">
            <img
              src={farmerAsset.url}
              alt="Productrice sénégalaise dans sa parcelle"
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div
              aria-hidden
              className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-forest-deep/80 to-transparent"
            />
          </div>
          <div className="glass-dark absolute right-4 bottom-4 left-4 rounded-[1.4rem] p-5 text-on-dark md:right-auto md:bottom-6 md:left-6 md:max-w-xs">
            <p className="flex items-center gap-2 text-sm font-semibold text-sun">
              <Languages className="h-4 w-4" /> Des conseils dans sa langue
            </p>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {["Wolof", "Pulaar", "Français"].map((l) => (
                <li
                  key={l}
                  className="rounded-full bg-on-dark/10 px-3 py-1 text-sm ring-1 ring-line-dark"
                >
                  {l}
                </li>
              ))}
            </ul>
          </div>
        </Reveal>

        <Reveal delay={120}>
          <AudienceHeading
            label="Producteurs"
            title={
              <>
                Mieux connaître sa parcelle <span className="text-leaf">pour mieux produire.</span>
              </>
            }
          />
          <div className="mt-10 grid gap-8">
            <Challenges
              items={[
                "Un accès limité à une information agricole fiable",
                "Des pertes de récolte difficiles à anticiper",
                "Des décisions agronomiques prises sans repères",
              ]}
            />
            <Values
              items={[
                "L'identification numérique de chaque parcelle",
                "Un suivi des cultures assisté par l'IA",
                "Le diagnostic des maladies et des ravageurs",
                "Des recommandations agricoles dans les langues locales, dont le wolof et le pulaar",
              ]}
            />
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/** Cooperatives — statement row, then a wide photo carrying the value band */
function Cooperatives() {
  const values = [
    "Gestion centralisée des parcelles",
    "Suivi des membres",
    "Suivi des campagnes agricoles",
    "Centralisation des données",
    "Tableaux de bord de performance",
  ];
  return (
    <section id="cooperatives" className="scroll-mt-24 bg-mist px-5 py-20 md:px-10 md:py-28">
      <div className="mx-auto max-w-[88rem]">
        <div className="grid gap-10 lg:grid-cols-[1.2fr_1fr] lg:items-end lg:gap-20">
          <Reveal>
            <AudienceHeading
              label="Coopératives agricoles"
              title={
                <>
                  Suivre tous vos membres <span className="text-leaf">d'un seul regard.</span>
                </>
              }
            />
          </Reveal>
          <Reveal delay={120}>
            <Challenges
              items={[
                "Des informations terrain dispersées",
                "Un suivi difficile des membres",
                "Des campagnes agricoles complexes à piloter",
              ]}
            />
          </Reveal>
        </div>

        <Reveal className="relative mt-12 overflow-hidden rounded-[2rem] md:mt-16">
          <div className="relative aspect-[4/5] sm:aspect-[16/10] lg:aspect-[21/9]">
            <img
              src={cooperative}
              alt="Membres d'une coopérative agricole réunis au bord de leurs champs"
              width={1280}
              height={960}
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover object-[center_35%]"
            />
            <div
              aria-hidden
              className="absolute inset-0 bg-gradient-to-t from-forest-deep/90 via-forest-deep/25 to-transparent"
            />
          </div>
          <div className="absolute inset-x-3 bottom-3 rounded-[1.5rem] glass-dark p-5 text-on-dark md:inset-x-5 md:bottom-5 md:p-7">
            <p className="text-sm font-semibold text-sun">Ce que PEST AI apporte</p>
            <ul className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-5">
              {values.map((v) => (
                <li key={v} className="flex items-start gap-2.5 text-[0.98rem] leading-snug">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-sun" />
                  {v}
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/** NGOs, institutions & agribusinesses — dark editorial block */
function Institutions() {
  return (
    <section id="institutions" className="scroll-mt-24 bg-paper px-3 py-3 md:px-6 md:py-6">
      <div className="mx-auto max-w-[90rem] overflow-hidden rounded-[2.5rem] bg-forest px-5 py-16 text-on-dark md:px-12 md:py-24 lg:px-16">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
          <Reveal className="flex flex-col">
            <AudienceHeading
              tone="dark"
              label="ONG, institutions & agro-industries"
              title={
                <>
                  Voir, mesurer et rendre compte{" "}
                  <span className="text-sun">de l'impact sur le terrain.</span>
                </>
              }
            />
            <div className="mt-10 grid gap-8">
              <Challenges
                tone="dark"
                items={[
                  "Une visibilité limitée sur les programmes agricoles",
                  "Un impact terrain difficile à mesurer",
                  "Des rapports fragmentés",
                ]}
              />
              <Values
                tone="dark"
                items={[
                  "Un suivi géospatial des parcelles et des territoires",
                  "Le suivi des projets agricoles",
                  "L'évaluation des performances",
                  "Des données fiables pour le reporting et la prise de décision",
                ]}
              />
            </div>
          </Reveal>

          <Reveal
            delay={120}
            className="relative min-h-[26rem] overflow-hidden rounded-[2rem] lg:min-h-0"
          >
            <img
              src={institutions}
              alt="Chargés de programme agricole en visite de terrain avec un producteur dans un champ de mil"
              width={1600}
              height={1200}
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div
              aria-hidden
              className="absolute inset-0 bg-gradient-to-t from-forest-deep/85 via-transparent to-transparent"
            />
            <div className="absolute inset-x-4 bottom-4 flex flex-wrap gap-2 md:inset-x-6 md:bottom-6">
              {[
                { icon: MapPinned, label: "Suivi géospatial" },
                { icon: Fingerprint, label: "Parcelles identifiées" },
                { icon: ShieldCheck, label: "Données vérifiables" },
              ].map((c) => (
                <span
                  key={c.label}
                  className="glass-dark inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium"
                >
                  <c.icon className="h-4 w-4 text-sun" /> {c.label}
                </span>
              ))}
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/** Banks, financial institutions & insurers — photo + SFA risk illustration */
function Finance() {
  return (
    <section id="finance" className="scroll-mt-24 bg-paper px-5 py-20 md:px-10 md:py-28">
      <div className="mx-auto grid max-w-[88rem] gap-12 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:gap-20">
        <Reveal className="lg:order-2">
          <AudienceHeading
            label="Banques, institutions financières & assureurs"
            title={
              <>
                Financer et assurer l'agriculture <span className="text-leaf">en confiance.</span>
              </>
            }
          />
          <div className="mt-10 grid gap-8">
            <Challenges
              items={[
                "Peu de données agricoles fiables",
                "Un risque difficile à évaluer à l'échelle de l'exploitation",
                "Des preuves insuffisantes pour décider d'un crédit ou d'une assurance",
              ]}
            />
            <Values
              items={[
                "Un score de risque dynamique à l'échelle de la parcelle, grâce au SFA",
                "Une intelligence du risque agricole",
                "Des données à l'appui du crédit, de l'assurance et du suivi de portefeuille",
              ]}
            />
          </div>
        </Reveal>

        <Reveal delay={120} className="relative pb-24 lg:order-1 lg:pb-28">
          <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] bg-mist">
            <img
              src={finance}
              alt="Chargé de crédit et producteur se serrant la main au bord d'un champ d'oignons"
              width={1600}
              height={1200}
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover"
            />
          </div>
          <SfaCard className="absolute right-3 bottom-0 left-3 md:right-auto md:left-8 md:w-[22rem]" />
        </Reveal>
      </div>
    </section>
  );
}

/** Schematic of the parcel-level risk score (no real figures). */
function SfaCard({ className }: { className?: string }) {
  const inputs = [
    "Historique de la parcelle",
    "Imagerie satellite",
    "Météo",
    "Pratiques agricoles",
  ];
  return (
    <div className={cn("rounded-[1.6rem] bg-ink-leaf p-6 text-on-dark shadow-soft", className)}>
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-sun">SFA · score de risque</p>
        <span className="rounded-full bg-on-dark/10 px-2.5 py-1 text-xs font-medium text-on-dark-soft">
          Dynamique
        </span>
      </div>
      <div className="mt-5 flex items-end gap-5">
        <svg viewBox="0 0 120 66" className="h-[4.5rem] w-32 shrink-0" aria-hidden>
          <path
            d="M10 60 A50 50 0 0 1 43 13"
            fill="none"
            className="stroke-leaf"
            strokeWidth="9"
            strokeLinecap="round"
          />
          <path
            d="M48 11.5 A50 50 0 0 1 72 11.5"
            fill="none"
            className="stroke-sun"
            strokeWidth="9"
            strokeLinecap="round"
          />
          <path
            d="M77 13 A50 50 0 0 1 110 60"
            fill="none"
            className="stroke-on-dark/25"
            strokeWidth="9"
            strokeLinecap="round"
          />
          <line
            x1="60"
            y1="60"
            x2="34"
            y2="28"
            className="stroke-on-dark"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx="60" cy="60" r="5" className="fill-on-dark" />
        </svg>
        <p className="text-sm leading-snug text-on-dark-soft">
          Mis à jour au fil de la saison, parcelle par parcelle.
        </p>
      </div>
      <ul className="mt-5 flex flex-wrap gap-1.5 border-t border-line-dark pt-4">
        {inputs.map((i) => (
          <li key={i} className="rounded-full bg-on-dark/10 px-2.5 py-1 text-xs">
            {i}
          </li>
        ))}
      </ul>
    </div>
  );
}

const INDEX = [
  { href: "#producteurs", label: "Producteurs" },
  { href: "#cooperatives", label: "Coopératives" },
  { href: "#institutions", label: "ONG & institutions" },
  { href: "#finance", label: "Banques & assurances" },
];

export function SolutionsAudiences() {
  return (
    <>
      <section id="acteurs" className="scroll-mt-20 bg-paper px-5 pt-20 md:px-10 md:pt-32">
        <Reveal className="mx-auto max-w-4xl text-center">
          <Eyebrow className="justify-center">Qui nous servons</Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.04] md:text-6xl">
            Quatre acteurs, <span className="text-leaf">une même réalité de terrain.</span>
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-ink-soft md:text-xl">
            Chacun regarde la parcelle à sa manière. PEST AI leur donne une information commune,
            fiable et utile pour décider.
          </p>
        </Reveal>
        <Reveal className="mt-10">
          <div className="-mx-5 overflow-x-auto px-5 pb-1 md:mx-0 md:px-0">
            <ul className="mx-auto flex w-max gap-1 rounded-full bg-mist p-1.5">
              {INDEX.map((x) => (
                <li key={x.href}>
                  <a
                    href={x.href}
                    className="block shrink-0 rounded-full px-5 py-3 text-[0.95rem] font-semibold text-ink-soft transition-colors hover:bg-forest hover:text-on-dark md:px-6"
                  >
                    {x.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </section>
      <Farmers />
      <Cooperatives />
      <Institutions />
      <Finance />
    </>
  );
}
