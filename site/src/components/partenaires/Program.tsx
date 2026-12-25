import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Bug,
  Check,
  FileCheck2,
  Leaf,
  Package,
  ShieldCheck,
  Sprout,
  FlaskConical,
  Info,
} from "lucide-react";
import { Eyebrow, Reveal } from "@/components/landing/shared";

const APPLY = "/partenaires/fournisseurs/candidature" as const;

function ApplyButton({ children, tone = "dark" }: { children: string; tone?: "dark" | "light" }) {
  return (
    <Link
      to={APPLY}
      className={`group inline-flex h-[3.6rem] items-center justify-between gap-5 rounded-full py-1.5 pr-1.5 pl-6 text-[0.95rem] font-semibold shadow-pill transition-transform duration-300 hover:-translate-y-0.5 ${tone === "dark" ? "bg-forest text-on-dark" : "bg-paper text-forest"}`}
    >
      <span>{children}</span>
      <span className="grid h-11 w-11 place-items-center rounded-full bg-leaf text-on-dark transition-transform duration-300 group-hover:translate-x-0.5">
        <ArrowRight className="h-4 w-4" />
      </span>
    </Link>
  );
}

const FACTS = [
  ["Objet", "Référencement de fournisseurs d'intrants agricoles"],
  ["Produits", "Phytosanitaires, biocontrôle, engrais, semences"],
  ["Exigence", "Produits homologués ou autorisés au Sénégal"],
  ["Dépôt", "En ligne, en 4 étapes"],
  ["Examen", "Étude du dossier par l'équipe PEST AI"],
];

export function ProgramHero() {
  return (
    <section className="relative isolate overflow-hidden bg-forest-deep text-on-dark">
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-full bg-hero-glow" />
      <div className="mx-auto grid max-w-[80rem] items-end gap-12 px-5 pt-36 pb-24 md:px-10 md:pt-44 md:pb-32 lg:grid-cols-[1.35fr_1fr]">
        <div>
          <p className="glass-dark inline-flex animate-rise items-center gap-2.5 rounded-full px-4 py-2 text-sm font-medium">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-leaf opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-leaf" />
            </span>
            Appel à partenariat · Candidatures ouvertes
          </p>
          <h1 className="mt-8 animate-rise text-[2.4rem] leading-[1.04] md:text-6xl">
            Proposez vos intrants <span className="text-sun">homologués</span> aux producteurs
            suivis par PEST AI.
          </h1>
          <p className="mt-7 max-w-2xl animate-rise text-lg leading-relaxed text-on-dark-soft md:text-xl">
            PEST AI lance un appel à partenariat auprès des fabricants, importateurs et
            distributeurs de produits phytosanitaires, d'engrais, de semences et de solutions de
            biocontrôle.
          </p>
          <div className="mt-10 flex animate-rise flex-wrap items-center gap-6">
            <ApplyButton tone="light">Déposer ma candidature</ApplyButton>
            <a
              href="#dossier"
              className="font-semibold text-on-dark-soft underline-offset-4 hover:text-sun hover:underline"
            >
              Voir le dossier à fournir
            </a>
          </div>
        </div>
        <dl className="glass-dark animate-rise rounded-[2rem] p-6 sm:p-8">
          <p className="text-xs font-semibold tracking-[0.2em] text-sun uppercase">
            Fiche de l'appel
          </p>
          {FACTS.map(([k, v]) => (
            <div
              key={k}
              className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-4 border-b border-line-dark py-4 last:border-0 last:pb-0"
            >
              <dt className="text-sm text-on-dark-soft">{k}</dt>
              <dd className="font-semibold leading-snug">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

export function ProgramWhy() {
  return (
    <section className="bg-paper px-5 py-16 md:px-10 md:py-24">
      <Reveal className="mx-auto grid max-w-[80rem] gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-20">
        <div>
          <Eyebrow>Objet de l'appel</Eyebrow>
          <h2 className="mt-5 text-[2.2rem] leading-[1.05] text-forest md:text-5xl">
            Le bon intrant, homologué, pour la bonne parcelle.
          </h2>
        </div>
        <div className="space-y-5 text-lg leading-relaxed text-ink-soft">
          <p>
            Sur les parcelles suivies par PEST AI OS, les agronomes diagnostiquent les ravageurs et
            les maladies, puis recommandent un traitement. Les coopératives et les producteurs ont
            ensuite besoin de savoir quel produit utiliser et auprès de qui l'acheter.
          </p>
          <p>
            Cet appel vise à constituer un réseau de fournisseurs identifiés, dont les produits sont
            documentés et autorisés à la vente au Sénégal.
          </p>
          <p className="rounded-2xl border-l-4 border-sun bg-sun/10 px-5 py-4 text-base text-forest">
            Ce n'est pas une place de marché : c'est un référencement sur dossier. PEST AI ne vend
            pas d'intrants et ne prend pas part aux transactions.
          </p>
        </div>
      </Reveal>
    </section>
  );
}

const PRODUCTS = [
  {
    icon: FlaskConical,
    title: "Produits phytosanitaires",
    examples: "Insecticides, fongicides, herbicides",
    rule: "Homologués par le Comité sahélien des pesticides (CSP) ou autorisés au Sénégal.",
  },
  {
    icon: Bug,
    title: "Biocontrôle",
    examples: "Biopesticides, auxiliaires, pièges et phéromones",
    rule: "Homologation ou autorisation applicable selon le type de produit.",
  },
  {
    icon: Sprout,
    title: "Engrais et amendements",
    examples: "Engrais minéraux, organiques, amendements",
    rule: "Conformes à la réglementation en vigueur au Sénégal.",
  },
  {
    icon: Leaf,
    title: "Semences",
    examples: "Céréales, légumineuses, maraîchage",
    rule: "Semences certifiées de variétés autorisées.",
  },
  {
    icon: Package,
    title: "Autres intrants",
    examples: "Biostimulants, matériel de traitement, équipements de protection",
    rule: "Fiche technique et conformité aux normes applicables.",
  },
];

export function ProgramWho() {
  return (
    <section className="bg-mist px-5 py-16 md:px-10 md:py-24">
      <div className="mx-auto max-w-[80rem]">
        <Reveal className="grid gap-6 lg:grid-cols-[1fr_1.2fr] lg:items-end">
          <div>
            <Eyebrow>Produits recherchés</Eyebrow>
            <h2 className="mt-5 text-[2.2rem] leading-[1.05] text-forest md:text-5xl">
              Les intrants concernés par l'appel.
            </h2>
          </div>
          <p className="text-lg leading-relaxed text-ink-soft">
            Chaque produit proposé doit pouvoir être vendu légalement au Sénégal. Les justificatifs
            sont demandés dans le formulaire de candidature.
          </p>
        </Reveal>
        <ul className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {PRODUCTS.map((p, i) => (
            <Reveal
              as="li"
              key={p.title}
              delay={i * 60}
              className="flex flex-col rounded-[1.75rem] bg-paper p-6 md:p-7"
            >
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-leaf/10 text-leaf">
                <p.icon className="h-5 w-5" />
              </span>
              <p className="mt-5 text-xl font-semibold text-forest">{p.title}</p>
              <p className="mt-1 text-ink-soft">{p.examples}</p>
              <p className="mt-5 flex gap-2.5 border-t border-border pt-4 text-sm leading-relaxed text-forest">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-leaf" />
                {p.rule}
              </p>
            </Reveal>
          ))}
          <Reveal
            as="li"
            delay={PRODUCTS.length * 60}
            className="flex flex-col justify-between rounded-[1.75rem] bg-forest p-6 text-on-dark md:p-7"
          >
            <div>
              <p className="text-xl font-semibold">Qui peut candidater ?</p>
              <p className="mt-3 leading-relaxed text-on-dark-soft">
                Fabricants, importateurs et distributeurs d'intrants établis au Sénégal ou
                représentés par une structure locale.
              </p>
            </div>
            <div className="mt-6">
              <ApplyButton tone="light">Déposer ma candidature</ApplyButton>
            </div>
          </Reveal>
        </ul>
      </div>
    </section>
  );
}

const BENEFITS = [
  {
    title: "Au moment du besoin",
    text: "Vos produits peuvent être proposés après un diagnostic, quand l'agronome valide qu'ils répondent au problème observé.",
  },
  {
    title: "Des acheteurs organisés",
    text: "Coopératives, unions de producteurs et programmes de développement qui utilisent PEST AI OS.",
  },
  {
    title: "Un catalogue documenté",
    text: "Fiches techniques, doses et conditions d'utilisation consultables par les équipes terrain.",
  },
  {
    title: "Un usage plus sûr",
    text: "Des produits homologués et bien utilisés : moins de contrefaçons, moins de mauvais traitements.",
  },
];

export function ProgramBenefits() {
  return (
    <section className="bg-forest px-5 py-16 text-on-dark md:px-10 md:py-24">
      <div className="mx-auto max-w-[80rem]">
        <Reveal className="max-w-3xl">
          <Eyebrow tone="light">Ce que le partenariat apporte</Eyebrow>
          <h2 className="mt-5 text-[2.2rem] leading-[1.05] md:text-5xl">
            Vos produits, là où les producteurs en ont besoin.
          </h2>
        </Reveal>
        <div className="mt-12 grid gap-px overflow-hidden rounded-[2rem] bg-line-dark ring-1 ring-line-dark md:grid-cols-2 lg:grid-cols-4">
          {BENEFITS.map((b) => (
            <div key={b.title} className="bg-forest p-7 md:p-8">
              <Check className="h-5 w-5 text-sun" />
              <p className="mt-5 text-xl font-semibold">{b.title}</p>
              <p className="mt-2 leading-relaxed text-on-dark-soft">{b.text}</p>
            </div>
          ))}
          <div className="col-span-full flex items-center bg-forest-deep px-7 py-5 md:px-8">
            <p className="flex gap-3 text-sm leading-relaxed text-on-dark-soft">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-sun" />
              Le référencement ne garantit ni ventes, ni commandes, ni recommandation automatique de
              vos produits.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

const REQUIREMENTS = [
  "Identification légale de l'entreprise (NINEA, RCCM)",
  "Présentation de l'entreprise et de ses zones de distribution",
  "Catalogue des produits proposés",
  "Fiches techniques et conditions d'utilisation",
  "Justificatifs d'homologation (CSP) ou d'autorisation pour les produits phytosanitaires",
  "Autres documents réglementaires applicables (certificats de semences, agréments)",
];

const STEPS = [
  "Dépôt de la candidature en ligne",
  "Étude de l'entreprise et du catalogue",
  "Vérification des homologations et justificatifs",
  "Décision et intégration au réseau",
];

export function ProgramRules() {
  return (
    <section id="dossier" className="scroll-mt-24 bg-paper px-5 py-16 md:px-10 md:py-24">
      <div className="mx-auto grid max-w-[80rem] gap-6 lg:grid-cols-2">
        <Reveal className="rounded-[2rem] border border-border p-7 md:p-10">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-sun/15 text-forest">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <h2 className="mt-6 text-3xl text-forest md:text-4xl">Dossier à fournir</h2>
          <ul className="mt-7 space-y-3.5">
            {REQUIREMENTS.map((r) => (
              <li key={r} className="flex gap-3 leading-relaxed text-ink">
                <FileCheck2 className="mt-1 h-4 w-4 shrink-0 text-leaf" /> {r}
              </li>
            ))}
          </ul>
          <p className="mt-8 border-t border-border pt-6 text-sm leading-relaxed text-ink-soft">
            Chaque candidature fait l'objet d'un examen documentaire. Le dépôt d'une candidature ne
            garantit pas son acceptation. Le référencement ne constitue pas une certification
            délivrée par PEST AI et ne remplace pas les contrôles des autorités compétentes.
          </p>
        </Reveal>
        <Reveal delay={100} className="rounded-[2rem] bg-mist p-7 md:p-10">
          <h2 className="text-3xl text-forest md:text-4xl">Déroulement de l'appel</h2>
          <ol className="relative mt-8 space-y-7 before:absolute before:top-2 before:bottom-2 before:left-[1.2rem] before:w-px before:bg-leaf/30">
            {STEPS.map((s, i) => (
              <li key={s} className="relative flex items-center gap-5">
                <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-forest text-sm font-semibold text-on-dark ring-4 ring-mist">
                  {i + 1}
                </span>
                <p className="text-lg font-semibold text-forest">{s}</p>
              </li>
            ))}
          </ol>
        </Reveal>
      </div>
    </section>
  );
}

export function ProgramCta() {
  return (
    <section className="bg-paper px-3 pb-3 md:px-6 md:pb-6">
      <Reveal className="mx-auto max-w-[90rem] rounded-[2.5rem] bg-sun px-6 py-16 text-center text-sun-foreground md:px-16 md:py-24">
        <h2 className="mx-auto max-w-4xl text-[2.2rem] leading-[1.05] md:text-6xl">
          Vous distribuez des intrants homologués ? Répondez à l'appel.
        </h2>
        <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed md:text-xl">
          Quatre étapes en ligne, une dizaine de minutes. Notre équipe étudie chaque dossier et
          revient vers vous.
        </p>
        <div className="mt-10 flex justify-center">
          <ApplyButton>Déposer ma candidature</ApplyButton>
        </div>
      </Reveal>
    </section>
  );
}
