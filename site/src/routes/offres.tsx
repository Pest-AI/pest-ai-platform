import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Banknote,
  Check,
  CloudSun,
  HandHeart,
  ListChecks,
  MessageSquareText,
  Microscope,
  Smartphone,
  Sparkles,
  TestTube,
  Users,
  Volume2,
  type LucideIcon,
} from "lucide-react";
import { Nav } from "@/components/landing/Nav";
import { FinalCta, Footer } from "@/components/landing/FinalCta";
import { Eyebrow, Reveal } from "@/components/landing/shared";
import { DEMO_URL } from "@/lib/contact";

const TITLE = "Offres PEST AI — Démarrer par un pilote, puis passer à l'échelle";
const DESCRIPTION =
  "Comment travailler avec PEST AI : un pilote sur une campagne, le déploiement pour une coopérative, un programme pour une ONG ou une institution, le SFA pour les banques et assureurs. Un devis selon vos producteurs et les services choisis.";

export const Route = createFileRoute("/offres")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
    ],
    links: [{ rel: "canonical", href: "/offres" }],
  }),
  component: OffersPage,
});

type Offer = {
  icon: LucideIcon;
  name: string;
  who: string;
  pitch: string;
  includes: string[];
  highlight?: boolean;
  cta: string;
};

const OFFERS: Offer[] = [
  {
    icon: Sparkles,
    name: "Pilote",
    who: "Une coopérative ou un groupe de coopératives",
    pitch: "Une campagne pour voir PEST AI fonctionner sur vos producteurs, avant de décider.",
    includes: [
      "Cadrage : zone, cultures, membres, ce que vous voulez mesurer",
      "Enrôlement des producteurs et AgroID de chaque parcelle",
      "Console de la coopérative et app des agents",
      "Suivi de la campagne jusqu'à la récolte pesée",
      "Bilan de fin de campagne",
    ],
    highlight: true,
    cta: "Préparer un pilote",
  },
  {
    icon: Users,
    name: "Coopérative",
    who: "Coopératives et unions",
    pitch: "Le registre, la campagne et la production de tous vos membres, saison après saison.",
    includes: [
      "Tout le pilote, pour l'ensemble des membres",
      "Itinéraires techniques et suivi des étapes",
      "Production attendue et pesée, parcelle par parcelle",
      "Services au choix : diagnostic, SMS, météo, sol",
    ],
    cta: "Demander un devis",
  },
  {
    icon: HandHeart,
    name: "Programme",
    who: "ONG, projets et institutions",
    pitch:
      "Plusieurs coopératives suivies dans un même programme, avec des rapports pour le bailleur.",
    includes: [
      "Espace programme et cadre de résultats",
      "Indicateurs calculés depuis le terrain",
      "Rapports figés, exportables en PDF et en Excel",
      "Petits effectifs masqués, données séparées par organisation",
    ],
    cta: "Parler de votre programme",
  },
  {
    icon: Banknote,
    name: "Financement",
    who: "Banques, IMF et assureurs",
    pitch: "Le score SFA et des dossiers vérifiables sur les coopératives que vous accompagnez.",
    includes: [
      "Portefeuille agricole par coopérative",
      "Score de fiabilité expliqué et historisé",
      "Dossiers de crédit et de sinistre",
      "Partage avec l'accord du producteur",
    ],
    cta: "Voir le SFA",
  },
];

const SERVICES: { icon: LucideIcon; label: string; text: string }[] = [
  {
    icon: Microscope,
    label: "Diagnostic par photo",
    text: "Proposé par l'IA, validé par un agronome avant toute réponse.",
  },
  {
    icon: MessageSquareText,
    label: "SMS aux producteurs",
    text: "Alertes et conseils, même sans smartphone.",
  },
  {
    icon: CloudSun,
    label: "Météo et alertes",
    text: "Prévisions de la zone et alertes quotidiennes.",
  },
  {
    icon: Smartphone,
    label: "App du producteur",
    text: "Son champ, son AgroID, ses diagnostics et ses conseils.",
  },
  {
    icon: ListChecks,
    label: "Itinéraires techniques",
    text: "Les étapes de chaque culture, suivies parcelle par parcelle.",
  },
  {
    icon: TestTube,
    label: "Mesure du sol",
    text: "Analyse au champ ou au laboratoire, doses conseillées.",
  },
  {
    icon: Volume2,
    label: "Conseils lus en wolof",
    text: "Les conseils du jour lus à voix haute dans l'app.",
  },
];

const PRICE_FACTORS = [
  "le nombre de producteurs et de parcelles suivis",
  "le nombre d'agents de terrain",
  "les services choisis (diagnostic, SMS, sol…)",
  "la durée : une campagne, une année ou plusieurs saisons",
];

function OffersPage() {
  return (
    <>
      <Nav />
      <main>
        <section className="bg-forest-deep px-5 pt-36 pb-16 text-on-dark md:px-10 md:pt-44 md:pb-20">
          <div className="mx-auto max-w-[88rem]">
            <Reveal className="max-w-3xl">
              <Eyebrow tone="light">Offres</Eyebrow>
              <h1 className="mt-5 text-4xl leading-[1.04] md:text-6xl">
                Commencez par une campagne. Gardez ce qui marche.
              </h1>
              <p className="mt-6 max-w-2xl text-lg leading-relaxed text-on-dark-soft">
                Chaque organisation démarre par un pilote sur ses propres producteurs. Ensuite, vous
                choisissez les services utiles et la durée qui vous convient : le devis suit.
              </p>
            </Reveal>
          </div>
        </section>

        <section className="bg-paper px-5 py-16 md:px-10 md:py-24">
          <div className="mx-auto grid max-w-[88rem] gap-4 md:grid-cols-2 xl:grid-cols-4">
            {OFFERS.map((o, i) => (
              <Reveal
                key={o.name}
                delay={i * 80}
                className={
                  o.highlight
                    ? "flex flex-col rounded-[1.75rem] bg-forest p-7 text-on-dark"
                    : "flex flex-col rounded-[1.75rem] bg-mist p-7 ring-1 ring-border"
                }
              >
                <span
                  className={
                    o.highlight
                      ? "grid size-12 place-items-center rounded-2xl bg-sun text-sun-foreground"
                      : "grid size-12 place-items-center rounded-2xl bg-leaf-soft text-leaf"
                  }
                >
                  <o.icon className="size-6" aria-hidden />
                </span>
                <h2 className="mt-6 text-3xl">{o.name}</h2>
                <p
                  className={
                    o.highlight ? "mt-1 text-sm text-sun" : "mt-1 text-sm font-semibold text-leaf"
                  }
                >
                  {o.who}
                </p>
                <p
                  className={
                    o.highlight
                      ? "mt-4 leading-relaxed text-on-dark-soft"
                      : "mt-4 leading-relaxed text-ink-soft"
                  }
                >
                  {o.pitch}
                </p>
                <ul className="mt-6 space-y-2.5">
                  {o.includes.map((it) => (
                    <li key={it} className="flex gap-2.5 text-sm leading-snug">
                      <Check
                        className={
                          o.highlight
                            ? "mt-0.5 size-4 shrink-0 text-sun"
                            : "mt-0.5 size-4 shrink-0 text-leaf"
                        }
                        aria-hidden
                      />
                      <span className={o.highlight ? "text-on-dark" : "text-forest"}>{it}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-auto pt-8">
                  {o.name === "Financement" ? (
                    <Link
                      to="/finance"
                      className="inline-flex items-center gap-2 text-sm font-semibold text-forest hover:underline"
                    >
                      {o.cta} <ArrowRight className="size-4" aria-hidden />
                    </Link>
                  ) : (
                    <a
                      href={DEMO_URL}
                      className={
                        o.highlight
                          ? "inline-flex items-center gap-2 rounded-full bg-sun px-5 py-2.5 text-sm font-semibold text-sun-foreground hover:brightness-105"
                          : "inline-flex items-center gap-2 text-sm font-semibold text-forest hover:underline"
                      }
                    >
                      {o.cta} <ArrowRight className="size-4" aria-hidden />
                    </a>
                  )}
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        <section className="bg-mist px-5 py-16 md:px-10 md:py-24">
          <div className="mx-auto max-w-[88rem]">
            <Reveal className="max-w-3xl">
              <Eyebrow>Services</Eyebrow>
              <h2 className="mt-5 text-4xl leading-[1.05] md:text-5xl">
                Ajoutez ce dont vos producteurs ont besoin.
              </h2>
              <p className="mt-5 text-lg leading-relaxed text-ink-soft">
                Le registre, les AgroID et le suivi de campagne sont la base. Les services
                ci-dessous s'ajoutent à une offre, selon vos besoins.
              </p>
            </Reveal>
            <ul className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {SERVICES.map((s, i) => (
                <Reveal
                  as="li"
                  key={s.label}
                  delay={i * 50}
                  className="rounded-[1.4rem] bg-paper p-6 ring-1 ring-border"
                >
                  <s.icon className="size-6 text-leaf" aria-hidden />
                  <p className="mt-4 font-display text-xl text-forest">{s.label}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{s.text}</p>
                </Reveal>
              ))}
            </ul>
          </div>
        </section>

        <section className="bg-paper px-5 py-16 md:px-10 md:py-24">
          <div className="mx-auto grid max-w-[88rem] gap-10 lg:grid-cols-2 lg:gap-16">
            <Reveal>
              <Eyebrow>Tarifs</Eyebrow>
              <h2 className="mt-5 text-4xl leading-[1.05] md:text-5xl">
                Un devis à votre mesure, après le cadrage.
              </h2>
              <p className="mt-5 text-lg leading-relaxed text-ink-soft">
                Nous ne publions pas de grille : une coopérative de quarante membres et un programme
                de plusieurs milliers de producteurs n'ont pas les mêmes besoins. Le prix dépend de
                :
              </p>
              <ul className="mt-6 space-y-3">
                {PRICE_FACTORS.map((f) => (
                  <li key={f} className="flex gap-3 text-lg text-forest">
                    <Check className="mt-1 size-5 shrink-0 text-leaf" aria-hidden />
                    {f}
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal
              delay={120}
              className="rounded-[1.75rem] bg-forest-deep p-8 text-on-dark md:p-10"
            >
              <p className="text-sm font-semibold text-sun">Comment se passe un pilote</p>
              <ol className="mt-6 space-y-6">
                {[
                  [
                    "Cadrage",
                    "Nous fixons ensemble la zone, les cultures, les membres et ce que vous voulez mesurer.",
                  ],
                  [
                    "Enrôlement",
                    "Vos agents enregistrent les producteurs et relèvent les parcelles au GPS.",
                  ],
                  [
                    "Suivi de campagne",
                    "Visites, problèmes au champ, opérations et récoltes, au fil de la saison.",
                  ],
                  [
                    "Bilan",
                    "Production, indicateurs et rapport : vous décidez de la suite sur des chiffres vérifiables.",
                  ],
                ].map(([t, d], i) => (
                  <li key={t} className="flex gap-4">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-sun font-semibold text-sun-foreground tabular-nums">
                      {i + 1}
                    </span>
                    <span>
                      <span className="block font-display text-xl">{t}</span>
                      <span className="mt-1 block leading-relaxed text-on-dark-soft">{d}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </Reveal>
          </div>
        </section>

        <FinalCta title="Préparons votre pilote ensemble." />
      </main>
      <Footer />
    </>
  );
}
