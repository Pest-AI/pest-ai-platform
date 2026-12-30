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
  Download,
  Share2,
} from "lucide-react";
import { Eyebrow, Reveal } from "@/components/landing/shared";
import { useDict, useI18n } from "@/i18n";
import { SITE_URL } from "@/lib/site";

const APPLY = "/partenaires/fournisseurs/candidature" as const;

const PROGRAM_EN: Record<string, string> = {
  "Faites circuler l'appel": "Spread the word",
  "Vos produits, recommandés là où la décision agricole se prend.":
    "Your products, recommended where farming decisions are made.",
  "Vous connaissez un fabricant, un distributeur agréé ou un développeur de bio-intrants ? Partagez-lui l'affiche de l'appel : son code QR mène directement au référencement.":
    "Know a manufacturer, an approved distributor or a bio-input developer? Share the call's poster with them: its QR code leads straight to the listing form.",
  "Télécharger l'affiche": "Download the poster",
  "Partager sur WhatsApp": "Share on WhatsApp",
  "Partager sur LinkedIn": "Share on LinkedIn",
  "Affiche de l'appel à partenariat fournisseurs de PEST AI : référencement gratuit, vérifié et ciblé pour les fongicides, insecticides, herbicides, biostimulants, fertilisants, semences certifiées et matériel de traitement.":
    "PEST AI supplier partnership call poster: free, verified and targeted listing for fungicides, insecticides, herbicides, biostimulants, fertilisers, certified seeds and spraying equipment.",
  "Affiche en français, format 4:5, prête pour LinkedIn, WhatsApp et l'impression.":
    "Poster in French, 4:5 format, ready for LinkedIn, WhatsApp and print.",
  Objet: "Purpose",
  "Référencement de fournisseurs d'intrants agricoles": "Listing of agricultural input suppliers",
  Produits: "Products",
  "Phytosanitaires, biocontrôle, engrais, semences":
    "Crop protection, biocontrol, fertilisers, seeds",
  Exigence: "Requirement",
  "Produits homologués ou autorisés au Sénégal": "Products registered or authorised in Senegal",
  Dépôt: "Submission",
  "En ligne, en 4 étapes": "Online, in 4 steps",
  Examen: "Review",
  "Étude du dossier par l'équipe PEST AI": "File reviewed by the PEST AI team",
  "Appel à partenariat · Candidatures ouvertes": "Call for partners · Applications open",
  "Proposez vos intrants": "Offer your",
  homologués: "registered",
  "aux producteurs suivis par PEST AI.": "inputs to the farmers followed by PEST AI.",
  "PEST AI lance un appel à partenariat auprès des fabricants, importateurs et distributeurs de produits phytosanitaires, d'engrais, de semences et de solutions de biocontrôle.":
    "PEST AI is launching a call for partners aimed at manufacturers, importers and distributors of crop protection products, fertilisers, seeds and biocontrol solutions.",
  "Déposer ma candidature": "Submit my application",
  "Voir le dossier à fournir": "See the documents required",
  "Fiche de l'appel": "Call summary",
  "Objet de l'appel": "Purpose of the call",
  "Le bon intrant, homologué, pour la bonne parcelle.":
    "The right registered input for the right plot.",
  "Sur les parcelles suivies par PEST AI OS, les agronomes diagnostiquent les ravageurs et les maladies, puis recommandent un traitement. Les coopératives et les producteurs ont ensuite besoin de savoir quel produit utiliser et auprès de qui l'acheter.":
    "On the plots followed in PEST AI OS, agronomists diagnose pests and diseases, then recommend a treatment. Cooperatives and farmers then need to know which product to use and who to buy it from.",
  "Cet appel vise à constituer un réseau de fournisseurs identifiés, dont les produits sont documentés et autorisés à la vente au Sénégal.":
    "This call aims to build a network of identified suppliers whose products are documented and authorised for sale in Senegal.",
  "Ce n'est pas une place de marché : c'est un référencement sur dossier. PEST AI ne vend pas d'intrants et ne prend pas part aux transactions.":
    "This is not a marketplace: it is a listing based on a review of your file. PEST AI does not sell inputs and takes no part in transactions.",
  "Produits phytosanitaires": "Crop protection products",
  "Insecticides, fongicides, herbicides": "Insecticides, fungicides, herbicides",
  "Homologués par le Comité sahélien des pesticides (CSP) ou autorisés au Sénégal.":
    "Registered by the Sahelian Pesticides Committee (CSP) or authorised in Senegal.",
  Biocontrôle: "Biocontrol",
  "Biopesticides, auxiliaires, pièges et phéromones":
    "Biopesticides, beneficial organisms, traps and pheromones",
  "Homologation ou autorisation applicable selon le type de produit.":
    "Registration or authorisation as applicable to the product type.",
  "Engrais et amendements": "Fertilisers and soil amendments",
  "Engrais minéraux, organiques, amendements": "Mineral and organic fertilisers, amendments",
  "Conformes à la réglementation en vigueur au Sénégal.":
    "Compliant with the regulations in force in Senegal.",
  Semences: "Seeds",
  "Céréales, légumineuses, maraîchage": "Cereals, legumes, vegetables",
  "Semences certifiées de variétés autorisées.": "Certified seed of authorised varieties.",
  "Autres intrants": "Other inputs",
  "Biostimulants, matériel de traitement, équipements de protection":
    "Biostimulants, spraying equipment, protective gear",
  "Fiche technique et conformité aux normes applicables.":
    "Technical data sheet and compliance with applicable standards.",
  "Produits recherchés": "Products sought",
  "Les intrants concernés par l'appel.": "The inputs covered by the call.",
  "Chaque produit proposé doit pouvoir être vendu légalement au Sénégal. Les justificatifs sont demandés dans le formulaire de candidature.":
    "Every product offered must be legally saleable in Senegal. Supporting documents are requested in the application form.",
  "Qui peut candidater ?": "Who can apply?",
  "Fabricants, importateurs et distributeurs d'intrants établis au Sénégal ou représentés par une structure locale.":
    "Input manufacturers, importers and distributors established in Senegal or represented by a local entity.",
  "Au moment du besoin": "When it's needed",
  "Vos produits peuvent être proposés après un diagnostic, quand l'agronome valide qu'ils répondent au problème observé.":
    "Your products can be suggested after a diagnosis, when the agronomist confirms they address the problem observed.",
  "Des acheteurs organisés": "Organised buyers",
  "Coopératives, unions de producteurs et programmes de développement qui utilisent PEST AI OS.":
    "Cooperatives, farmer unions and development programmes that use PEST AI OS.",
  "Un catalogue documenté": "A documented catalogue",
  "Fiches techniques, doses et conditions d'utilisation consultables par les équipes terrain.":
    "Technical data sheets, doses and conditions of use available to field teams.",
  "Un usage plus sûr": "Safer use",
  "Des produits homologués et bien utilisés : moins de contrefaçons, moins de mauvais traitements.":
    "Registered products used correctly: fewer counterfeits, fewer wrong treatments.",
  "Ce que le partenariat apporte": "What the partnership brings",
  "Vos produits, là où les producteurs en ont besoin.": "Your products, where farmers need them.",
  "Le référencement ne garantit ni ventes, ni commandes, ni recommandation automatique de vos produits.":
    "Being listed does not guarantee sales, orders or automatic recommendation of your products.",
  "Identification légale de l'entreprise (NINEA, RCCM)":
    "Legal identification of the company (NINEA, RCCM)",
  "Présentation de l'entreprise et de ses zones de distribution":
    "Company presentation and distribution areas",
  "Catalogue des produits proposés": "Catalogue of the products offered",
  "Fiches techniques et conditions d'utilisation": "Technical data sheets and conditions of use",
  "Justificatifs d'homologation (CSP) ou d'autorisation pour les produits phytosanitaires":
    "Proof of registration (CSP) or authorisation for crop protection products",
  "Autres documents réglementaires applicables (certificats de semences, agréments)":
    "Other applicable regulatory documents (seed certificates, approvals)",
  "Dépôt de la candidature en ligne": "Online submission of the application",
  "Étude de l'entreprise et du catalogue": "Review of the company and its catalogue",
  "Vérification des homologations et justificatifs":
    "Check of registrations and supporting documents",
  "Décision et intégration au réseau": "Decision and admission to the network",
  "Dossier à fournir": "Documents required",
  "Chaque candidature fait l'objet d'un examen documentaire. Le dépôt d'une candidature ne garantit pas son acceptation. Le référencement ne constitue pas une certification délivrée par PEST AI et ne remplace pas les contrôles des autorités compétentes.":
    "Every application undergoes a document review. Submitting an application does not guarantee acceptance. Being listed is not a certification issued by PEST AI and does not replace checks by the competent authorities.",
  "Déroulement de l'appel": "How the call works",
  "Vous distribuez des intrants homologués ? Répondez à l'appel.":
    "Do you distribute registered inputs? Answer the call.",
  "Quatre étapes en ligne, une dizaine de minutes. Notre équipe étudie chaque dossier et revient vers vous.":
    "Four online steps, about ten minutes. Our team reviews every file and gets back to you.",
};

function ApplyButton({ children, tone = "dark" }: { children: string; tone?: "dark" | "light" }) {
  const L = useDict(PROGRAM_EN);
  const { lp } = useI18n();
  return (
    <Link
      to={lp(APPLY)}
      className={`group inline-flex h-[3.6rem] items-center justify-between gap-5 rounded-full py-1.5 pr-1.5 pl-6 text-[0.95rem] font-semibold shadow-pill transition-transform duration-300 hover:-translate-y-0.5 ${tone === "dark" ? "bg-forest text-on-dark" : "bg-paper text-forest"}`}
    >
      <span>{L(children)}</span>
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
  const L = useDict(PROGRAM_EN);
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
            {L("Appel à partenariat · Candidatures ouvertes")}
          </p>
          <h1 className="mt-8 animate-rise text-[2.4rem] leading-[1.04] md:text-6xl">
            {L("Proposez vos intrants")} <span className="text-sun">{L("homologués")}</span>{" "}
            {L("aux producteurs suivis par PEST AI.")}
          </h1>
          <p className="mt-7 max-w-2xl animate-rise text-lg leading-relaxed text-on-dark-soft md:text-xl">
            {L(
              "PEST AI lance un appel à partenariat auprès des fabricants, importateurs et distributeurs de produits phytosanitaires, d'engrais, de semences et de solutions de biocontrôle.",
            )}
          </p>
          <div className="mt-10 flex animate-rise flex-wrap items-center gap-6">
            <ApplyButton tone="light">Déposer ma candidature</ApplyButton>
            <a
              href="#dossier"
              className="font-semibold text-on-dark-soft underline-offset-4 hover:text-sun hover:underline"
            >
              {L("Voir le dossier à fournir")}
            </a>
          </div>
        </div>
        <dl className="glass-dark animate-rise rounded-[2rem] p-6 sm:p-8">
          <p className="text-xs font-semibold tracking-[0.2em] text-sun uppercase">
            {L("Fiche de l'appel")}
          </p>
          {FACTS.map(([k, v]) => (
            <div
              key={k}
              className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-4 border-b border-line-dark py-4 last:border-0 last:pb-0"
            >
              <dt className="text-sm text-on-dark-soft">{L(k)}</dt>
              <dd className="font-semibold leading-snug">{L(v)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

export function ProgramWhy() {
  const L = useDict(PROGRAM_EN);
  return (
    <section className="bg-paper px-5 py-16 md:px-10 md:py-24">
      <Reveal className="mx-auto grid max-w-[80rem] gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-20">
        <div>
          <Eyebrow>{L("Objet de l'appel")}</Eyebrow>
          <h2 className="mt-5 text-[2.2rem] leading-[1.05] text-forest md:text-5xl">
            {L("Le bon intrant, homologué, pour la bonne parcelle.")}
          </h2>
        </div>
        <div className="space-y-5 text-lg leading-relaxed text-ink-soft">
          <p>
            {L(
              "Sur les parcelles suivies par PEST AI OS, les agronomes diagnostiquent les ravageurs et les maladies, puis recommandent un traitement. Les coopératives et les producteurs ont ensuite besoin de savoir quel produit utiliser et auprès de qui l'acheter.",
            )}
          </p>
          <p>
            {L(
              "Cet appel vise à constituer un réseau de fournisseurs identifiés, dont les produits sont documentés et autorisés à la vente au Sénégal.",
            )}
          </p>
          <p className="rounded-2xl border-l-4 border-sun bg-sun/10 px-5 py-4 text-base text-forest">
            {L(
              "Ce n'est pas une place de marché : c'est un référencement sur dossier. PEST AI ne vend pas d'intrants et ne prend pas part aux transactions.",
            )}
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
  const L = useDict(PROGRAM_EN);
  return (
    <section className="bg-mist px-5 py-16 md:px-10 md:py-24">
      <div className="mx-auto max-w-[80rem]">
        <Reveal className="grid gap-6 lg:grid-cols-[1fr_1.2fr] lg:items-end">
          <div>
            <Eyebrow>{L("Produits recherchés")}</Eyebrow>
            <h2 className="mt-5 text-[2.2rem] leading-[1.05] text-forest md:text-5xl">
              {L("Les intrants concernés par l'appel.")}
            </h2>
          </div>
          <p className="text-lg leading-relaxed text-ink-soft">
            {L(
              "Chaque produit proposé doit pouvoir être vendu légalement au Sénégal. Les justificatifs sont demandés dans le formulaire de candidature.",
            )}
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
              <p className="mt-5 text-xl font-semibold text-forest">{L(p.title)}</p>
              <p className="mt-1 text-ink-soft">{L(p.examples)}</p>
              <p className="mt-5 flex gap-2.5 border-t border-border pt-4 text-sm leading-relaxed text-forest">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-leaf" />
                {L(p.rule)}
              </p>
            </Reveal>
          ))}
          <Reveal
            as="li"
            delay={PRODUCTS.length * 60}
            className="flex flex-col justify-between rounded-[1.75rem] bg-forest p-6 text-on-dark md:p-7"
          >
            <div>
              <p className="text-xl font-semibold">{L("Qui peut candidater ?")}</p>
              <p className="mt-3 leading-relaxed text-on-dark-soft">
                {L(
                  "Fabricants, importateurs et distributeurs d'intrants établis au Sénégal ou représentés par une structure locale.",
                )}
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
  const L = useDict(PROGRAM_EN);
  return (
    <section className="bg-forest px-5 py-16 text-on-dark md:px-10 md:py-24">
      <div className="mx-auto max-w-[80rem]">
        <Reveal className="mx-auto max-w-3xl text-center">
          <Eyebrow tone="light" className="justify-center">
            {L("Ce que le partenariat apporte")}
          </Eyebrow>
          <h2 className="mt-5 text-[2.2rem] leading-[1.05] md:text-5xl">
            {L("Vos produits, là où les producteurs en ont besoin.")}
          </h2>
        </Reveal>
        <div className="mt-12 grid gap-px overflow-hidden rounded-[2rem] bg-line-dark ring-1 ring-line-dark md:grid-cols-2 lg:grid-cols-4">
          {BENEFITS.map((b) => (
            <div key={b.title} className="bg-forest p-7 md:p-8">
              <Check className="h-5 w-5 text-sun" />
              <p className="mt-5 text-xl font-semibold">{L(b.title)}</p>
              <p className="mt-2 leading-relaxed text-on-dark-soft">{L(b.text)}</p>
            </div>
          ))}
          <div className="col-span-full flex items-center bg-forest-deep px-7 py-5 md:px-8">
            <p className="flex gap-3 text-sm leading-relaxed text-on-dark-soft">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-sun" />
              {L(
                "Le référencement ne garantit ni ventes, ni commandes, ni recommandation automatique de vos produits.",
              )}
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
  const L = useDict(PROGRAM_EN);
  return (
    <section id="dossier" className="scroll-mt-24 bg-paper px-5 py-16 md:px-10 md:py-24">
      <div className="mx-auto grid max-w-[80rem] gap-6 lg:grid-cols-2">
        <Reveal className="rounded-[2rem] border border-border p-7 md:p-10">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-sun/15 text-forest">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <h2 className="mt-6 text-3xl text-forest md:text-4xl">{L("Dossier à fournir")}</h2>
          <ul className="mt-7 space-y-3.5">
            {REQUIREMENTS.map((r) => (
              <li key={r} className="flex gap-3 leading-relaxed text-ink">
                <FileCheck2 className="mt-1 h-4 w-4 shrink-0 text-leaf" /> {L(r)}
              </li>
            ))}
          </ul>
          <p className="mt-8 border-t border-border pt-6 text-sm leading-relaxed text-ink-soft">
            {L(
              "Chaque candidature fait l'objet d'un examen documentaire. Le dépôt d'une candidature ne garantit pas son acceptation. Le référencement ne constitue pas une certification délivrée par PEST AI et ne remplace pas les contrôles des autorités compétentes.",
            )}
          </p>
        </Reveal>
        <Reveal delay={100} className="rounded-[2rem] bg-mist p-7 md:p-10">
          <h2 className="text-3xl text-forest md:text-4xl">{L("Déroulement de l'appel")}</h2>
          <ol className="relative mt-8 space-y-7 before:absolute before:top-2 before:bottom-2 before:left-[1.2rem] before:w-px before:bg-leaf/30">
            {STEPS.map((s, i) => (
              <li key={s} className="relative flex items-center gap-5">
                <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-forest text-sm font-semibold text-on-dark ring-4 ring-mist">
                  {i + 1}
                </span>
                <p className="text-lg font-semibold text-forest">{L(s)}</p>
              </li>
            ))}
          </ol>
        </Reveal>
      </div>
    </section>
  );
}

const POSTER = "/partenaires/affiche-appel-partenariat-fournisseurs.jpg";
const POSTER_PREVIEW = "/partenaires/affiche-appel-partenariat-fournisseurs-apercu.webp";

/** L'affiche de l'appel, à télécharger ou à partager (WhatsApp, LinkedIn). */
export function ProgramShare() {
  const L = useDict(PROGRAM_EN);
  const page = `${SITE_URL}/partenaires/fournisseurs`;
  const message = `PEST AI lance un appel à partenariat fournisseurs : référencement gratuit, vérifié et ciblé des intrants homologués. ${page}`;
  const share = [
    {
      label: L("Partager sur WhatsApp"),
      href: `https://wa.me/?text=${encodeURIComponent(message)}`,
    },
    {
      label: L("Partager sur LinkedIn"),
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(page)}`,
    },
  ];
  return (
    <section className="bg-paper px-5 py-16 md:px-10 md:py-24">
      <Reveal className="mx-auto grid max-w-[80rem] items-center gap-12 lg:grid-cols-[1fr_minmax(0,26rem)] lg:gap-20">
        <div>
          <Eyebrow>{L("Faites circuler l'appel")}</Eyebrow>
          <h2 className="mt-5 text-[2.2rem] leading-[1.05] text-forest md:text-5xl">
            {L("Vos produits, recommandés là où la décision agricole se prend.")}
          </h2>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-soft">
            {L(
              "Vous connaissez un fabricant, un distributeur agréé ou un développeur de bio-intrants ? Partagez-lui l'affiche de l'appel : son code QR mène directement au référencement.",
            )}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href={POSTER}
              download
              className="inline-flex items-center gap-2 rounded-full bg-forest px-6 py-3 font-semibold text-on-dark transition hover:bg-forest-deep"
            >
              <Download className="h-4 w-4" /> {L("Télécharger l'affiche")}
            </a>
            {share.map((s) => (
              <a
                key={s.href}
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-border px-6 py-3 font-semibold text-forest transition hover:border-forest"
              >
                <Share2 className="h-4 w-4" /> {s.label}
              </a>
            ))}
          </div>
          <p className="mt-4 text-sm text-ink-soft">
            {L("Affiche en français, format 4:5, prête pour LinkedIn, WhatsApp et l'impression.")}
          </p>
        </div>
        <a href={POSTER} target="_blank" rel="noopener" className="group block">
          <img
            src={POSTER_PREVIEW}
            width={900}
            height={1125}
            loading="lazy"
            decoding="async"
            alt={L(
              "Affiche de l'appel à partenariat fournisseurs de PEST AI : référencement gratuit, vérifié et ciblé pour les fongicides, insecticides, herbicides, biostimulants, fertilisants, semences certifiées et matériel de traitement.",
            )}
            className="w-full rounded-[1.75rem] border border-border shadow-[0_30px_60px_-30px_rgba(16,35,26,0.45)] transition duration-300 group-hover:-translate-y-1"
          />
        </a>
      </Reveal>
    </section>
  );
}

export function ProgramCta() {
  const L = useDict(PROGRAM_EN);
  return (
    <section className="bg-paper px-3 pb-3 md:px-6 md:pb-6">
      <Reveal className="mx-auto max-w-[90rem] rounded-[2.5rem] bg-sun px-6 py-16 text-center text-sun-foreground md:px-16 md:py-24">
        <h2 className="mx-auto max-w-4xl text-[2.2rem] leading-[1.05] md:text-6xl">
          {L("Vous distribuez des intrants homologués ? Répondez à l'appel.")}
        </h2>
        <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed md:text-xl">
          {L(
            "Quatre étapes en ligne, une dizaine de minutes. Notre équipe étudie chaque dossier et revient vers vous.",
          )}
        </p>
        <div className="mt-10 flex justify-center">
          <ApplyButton>Déposer ma candidature</ApplyButton>
        </div>
      </Reveal>
    </section>
  );
}
