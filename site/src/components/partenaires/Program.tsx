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
  ["Nature", "Programme de référencement sur dossier"],
  ["Public", "Fabricants, importateurs et distributeurs d'intrants"],
  ["Territoire", "6 zones agroécologiques du Sénégal"],
  ["Candidature", "En ligne, en 4 étapes"],
  ["Examen", "Étude documentaire par l'équipe PEST AI"],
];

export function ProgramHero() {
  return (
    <section className="relative isolate overflow-hidden bg-forest-deep text-on-dark">
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-full bg-hero-glow" />
      <div className="mx-auto grid max-w-[80rem] items-end gap-12 px-5 pt-36 pb-24 md:px-10 md:pt-44 md:pb-32 lg:grid-cols-[1.35fr_1fr]">
        <div>
          <p className="glass-dark inline-flex animate-rise items-center gap-2.5 rounded-full px-4 py-2 text-sm font-medium">
            <span className="h-2 w-2 rounded-full bg-sun" /> Programme Partenaires Fournisseurs
          </p>
          <h1 className="mt-8 animate-rise text-[2.4rem] leading-[1.04] md:text-6xl">
            Un réseau de fournisseurs <span className="text-sun">identifiés et documentés</span> au
            service des producteurs.
          </h1>
          <p className="mt-7 max-w-2xl animate-rise text-lg leading-relaxed text-on-dark-soft md:text-xl">
            Rejoignez le réseau de fournisseurs partenaires de PEST AI OS et présentez vos produits
            aux producteurs, coopératives et acteurs de la chaîne de valeur agricole.
          </p>
          <div className="mt-10 flex animate-rise flex-wrap items-center gap-6">
            <ApplyButton tone="light">Devenir fournisseur partenaire</ApplyButton>
            <a
              href="#conditions"
              className="font-semibold text-on-dark-soft underline-offset-4 hover:text-sun hover:underline"
            >
              Voir les conditions
            </a>
          </div>
        </div>
        <dl className="glass-dark animate-rise rounded-[2rem] p-6 sm:p-8">
          <p className="text-xs font-semibold tracking-[0.2em] text-sun uppercase">
            Fiche du programme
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

const ZONES = [
  ["Vallée du fleuve Sénégal", "Riz irrigué, oignon, tomate"],
  ["Niayes", "Maraîchage, horticulture"],
  ["Bassin arachidier", "Arachide, mil, niébé"],
  ["Zone sylvopastorale", "Élevage, cultures pluviales"],
  ["Sénégal oriental", "Coton, maïs, sorgho"],
  ["Casamance", "Riz pluvial, arboriculture"],
];

export function ProgramZones() {
  return (
    <section className="bg-paper px-5 py-16 md:px-10 md:py-24">
      <div className="mx-auto max-w-[80rem]">
        <Reveal className="grid gap-6 lg:grid-cols-[1fr_1.2fr] lg:items-end">
          <div>
            <Eyebrow>Ancrage territorial</Eyebrow>
            <h2 className="mt-5 text-[2.2rem] leading-[1.05] text-forest md:text-5xl">
              Pensé zone par zone.
            </h2>
          </div>
          <p className="text-lg leading-relaxed text-ink-soft">
            Chaque fournisseur indique les zones agroécologiques qu'il dessert. Ainsi, l'offre
            d'intrants est rapprochée des cultures et des réalités de chaque territoire.
          </p>
        </Reveal>
        <ul className="mt-12 grid gap-px overflow-hidden rounded-[2rem] bg-border ring-1 ring-border sm:grid-cols-2 lg:grid-cols-3">
          {ZONES.map(([z, c], i) => (
            <li key={z} className="group bg-paper p-7 transition-colors duration-300 hover:bg-mist">
              <span className="font-brand text-sm font-bold text-leaf">
                {String(i + 1).padStart(2, "0")}
              </span>
              <p className="mt-4 text-xl font-semibold text-forest">{z}</p>
              <p className="mt-1 text-ink-soft">{c}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function ProgramWhy() {
  return (
    <section className="bg-paper px-5 py-16 md:px-10 md:py-24">
      <Reveal className="mx-auto grid max-w-[80rem] gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-20">
        <div>
          <Eyebrow>Le programme</Eyebrow>
          <h2 className="mt-5 text-[2.2rem] leading-[1.05] text-forest md:text-5xl">
            Le bon intrant, au bon endroit, pour la bonne parcelle.
          </h2>
        </div>
        <div className="space-y-5 text-lg leading-relaxed text-ink-soft">
          <p>
            Sur le terrain, l'accès à des intrants fiables reste l'un des premiers freins à la
            productivité. Les producteurs et les coopératives manquent souvent de repères pour
            savoir quoi utiliser, où le trouver et auprès de qui.
          </p>
          <p>
            PEST AI construit un réseau de fournisseurs identifiés et documentés pour rapprocher
            l'offre d'intrants des besoins réels observés sur les parcelles suivies par PEST AI OS.
          </p>
          <p className="rounded-2xl border-l-4 border-sun bg-sun/10 px-5 py-4 text-base text-forest">
            Ce n'est pas une place de marché : c'est un programme de référencement. Chaque
            fournisseur présente son entreprise et son catalogue, que notre équipe étudie avant tout
            référencement éventuel.
          </p>
        </div>
      </Reveal>
    </section>
  );
}

const WHO = [
  { icon: Sprout, title: "Engrais et amendements" },
  { icon: Leaf, title: "Semences" },
  { icon: FlaskConical, title: "Produits phytosanitaires" },
  { icon: Bug, title: "Biocontrôle et protection des cultures" },
  { icon: Package, title: "Autres solutions et intrants agricoles" },
];

export function ProgramWho() {
  return (
    <section className="bg-mist px-5 py-16 md:px-10 md:py-24">
      <div className="mx-auto max-w-[80rem]">
        <Reveal className="mx-auto max-w-3xl text-center">
          <Eyebrow className="justify-center">Fournisseurs concernés</Eyebrow>
          <h2 className="mt-5 text-[2.2rem] leading-[1.05] text-forest md:text-5xl">
            À qui s'adresse le programme ?
          </h2>
        </Reveal>
        <ul className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {WHO.map((w, i) => (
            <Reveal
              as="li"
              key={w.title}
              delay={i * 70}
              className="flex items-center gap-4 rounded-[1.5rem] bg-paper p-5 lg:flex-col lg:items-start lg:p-6"
            >
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-leaf/10 text-leaf">
                <w.icon className="h-5 w-5" />
              </span>
              <p className="font-semibold leading-snug text-forest">{w.title}</p>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}

const BENEFITS = [
  {
    title: "Visibilité",
    text: "Faites connaître votre entreprise auprès des producteurs et des coopératives.",
  },
  {
    title: "Catalogue valorisé",
    text: "Présentez vos produits avec leurs fiches techniques et conditions d'utilisation.",
  },
  {
    title: "Intégration numérique",
    text: "Possibilité d'intégration dans l'écosystème numérique PEST AI OS.",
  },
  {
    title: "Collaborations",
    text: "Des opportunités d'échange avec les acteurs de la chaîne de valeur agricole.",
  },
  {
    title: "Lien avec l'agronomie",
    text: "Vos produits peuvent être associés à des recommandations agronomiques, lorsque c'est pertinent et validé.",
  },
];

export function ProgramBenefits() {
  return (
    <section className="bg-forest px-5 py-16 text-on-dark md:px-10 md:py-24">
      <div className="mx-auto max-w-[80rem]">
        <Reveal className="max-w-3xl">
          <Eyebrow tone="light">Avantages du partenariat</Eyebrow>
          <h2 className="mt-5 text-[2.2rem] leading-[1.05] md:text-5xl">
            Ce que le programme vous apporte.
          </h2>
        </Reveal>
        <div className="mt-12 grid gap-px overflow-hidden rounded-[2rem] bg-line-dark ring-1 ring-line-dark md:grid-cols-2 lg:grid-cols-3">
          {BENEFITS.map((b) => (
            <div key={b.title} className="bg-forest p-7 md:p-8">
              <Check className="h-5 w-5 text-sun" />
              <p className="mt-5 text-xl font-semibold">{b.title}</p>
              <p className="mt-2 leading-relaxed text-on-dark-soft">{b.text}</p>
            </div>
          ))}
          <div className="flex items-end bg-forest-deep p-7 md:p-8">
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
  "Identification légale du fournisseur",
  "Informations complètes sur l'entreprise",
  "Catalogue des produits",
  "Fiches techniques et informations d'utilisation",
  "Documents réglementaires applicables",
  "Justificatifs d'homologation ou d'autorisation pour les produits phytosanitaires commercialisés au Sénégal, selon les exigences applicables",
];

const STEPS = [
  "Soumission de la candidature",
  "Analyse des informations sur l'entreprise",
  "Vérification du catalogue et des justificatifs",
  "Décision de référencement et intégration éventuelle",
];

export function ProgramRules() {
  return (
    <section id="conditions" className="scroll-mt-24 bg-paper px-5 py-16 md:px-10 md:py-24">
      <div className="mx-auto grid max-w-[80rem] gap-6 lg:grid-cols-2">
        <Reveal className="rounded-[2rem] border border-border p-7 md:p-10">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-sun/15 text-forest">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <h2 className="mt-6 text-3xl text-forest md:text-4xl">Conditions et transparence</h2>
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
          <h2 className="text-3xl text-forest md:text-4xl">Processus de référencement</h2>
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
          Vous souhaitez rejoindre notre réseau de fournisseurs ?
        </h2>
        <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed md:text-xl">
          Présentez votre entreprise et votre catalogue. Notre équipe étudiera votre candidature.
        </p>
        <div className="mt-10 flex justify-center">
          <ApplyButton>Déposer ma candidature</ApplyButton>
        </div>
      </Reveal>
    </section>
  );
}
