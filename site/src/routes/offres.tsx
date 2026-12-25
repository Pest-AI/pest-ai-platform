import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Banknote,
  Factory,
  GraduationCap,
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
  Workflow,
  type LucideIcon,
} from "lucide-react";
import { Nav } from "@/components/landing/Nav";
import { FinalCta, Footer } from "@/components/landing/FinalCta";
import { Eyebrow, Reveal } from "@/components/landing/shared";
import { DEMO_URL, offerUrl, type OfferId } from "@/lib/contact";

const TITLE = "Offres PEST AI — Tool, Bennoo, Dimbali, Mbay, Kóolute";
const DESCRIPTION =
  "Les offres PEST AI : Tool (pilote), Bennoo (coopératives), Dimbali (ONG et programmes), Mbay (agro-industrie) et Kóolute (financement, score SFA). Fonctionnalités incluses, mise en place sur devis.";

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
  id: OfferId;
  icon: LucideIcon;
  /** Nom commercial, en wolof. */
  brand: string;
  /** Sens du nom, en français. */
  meaning: string;
  name: string;
  who: string;
  pitch: string;
  outcomes: string[];
  features: string[];
  terms: [string, string][];
  highlight?: string;
  more?: { to: "/cooperatives" | "/ong" | "/agro-industriels" | "/finance"; label: string };
};

const OFFERS: Offer[] = [
  {
    id: "pilote",
    brand: "Tool",
    meaning: "le champ",
    icon: Sparkles,
    name: "Pilote",
    who: "Toute organisation qui découvre PEST AI",
    pitch:
      "Une campagne sur vos propres producteurs pour voir PEST AI fonctionner, avant de vous engager plus loin.",
    outcomes: [
      "Des parcelles identifiées et mesurées dès le début de la campagne",
      "La campagne suivie jusqu'à la récolte pesée",
      "Un bilan chiffré pour décider de la suite",
    ],
    features: [
      "Cadrage : zone, cultures, producteurs, indicateurs",
      "Enrôlement des producteurs et AgroID de chaque parcelle",
      "Console Web OS et application des agents",
      "Diagnostic par photo validé par un agronome",
      "Suivi des visites, des étapes et des récoltes",
      "Rapport de fin de campagne",
    ],
    terms: [
      ["Durée", "Une campagne"],
      ["Mise en place", "Formation des agents incluse"],
      ["Ensuite", "Passage à Bennoo, Dimbali ou Mbay"],
    ],
    highlight: "Recommandé pour commencer",
  },
  {
    id: "cooperative",
    brand: "Bennoo",
    meaning: "l'union",
    icon: Users,
    name: "Coopérative",
    who: "Coopératives et unions de producteurs",
    pitch:
      "Le registre, la campagne et la production de tous vos membres, saison après saison, dans un seul outil.",
    outcomes: [
      "Un registre à jour des membres et des parcelles",
      "Une production connue avant la récolte",
      "Des chiffres à montrer aux acheteurs et à la banque",
    ],
    features: [
      "Registre des membres et AgroID de toutes les parcelles",
      "Itinéraires techniques et suivi des étapes",
      "Application des agents, même hors connexion",
      "Diagnostic par photo et conseils aux producteurs",
      "Production attendue et pesée, parcelle par parcelle",
      "Carte des parcelles et rapports exportables",
    ],
    terms: [
      ["Durée", "Par campagne, renouvelable"],
      ["Mise en place", "Enrôlement et formation des agents"],
      ["Accès", "Console, app agents, app producteurs"],
    ],
    more: { to: "/cooperatives", label: "Voir la solution coopératives" },
  },
  {
    id: "programme",
    brand: "Dimbali",
    meaning: "aider, soutenir",
    icon: HandHeart,
    name: "Programme",
    who: "ONG, projets de développement et institutions",
    pitch:
      "Plusieurs coopératives suivies dans un même programme, avec des indicateurs et des rapports pour le bailleur.",
    outcomes: [
      "Des indicateurs calculés depuis le terrain, pas déclarés",
      "Des rapports bailleurs prêts, que vous pouvez défendre",
      "Une vue de chaque coopérative du programme",
    ],
    features: [
      "Espace programme et cadre de résultats",
      "Toutes les fonctions de l'offre Coopérative",
      "Indicateurs consolidés (producteurs, femmes, parcelles)",
      "Rapports figés, exportables en PDF et en Excel",
      "Données séparées par organisation, petits effectifs masqués",
      "Accès pour le bailleur et les partenaires",
    ],
    terms: [
      ["Durée", "La durée du programme"],
      ["Mise en place", "Cadrage des indicateurs avec votre équipe"],
      ["Budget", "S'intègre dans le budget du projet"],
    ],
    more: { to: "/ong", label: "Voir la solution ONG et programmes" },
  },
  {
    id: "agro-industrie",
    brand: "Mbay",
    meaning: "la culture de la terre",
    icon: Factory,
    name: "Agro-industrie",
    who: "Rizeries, transformateurs, exportateurs, sociétés semencières",
    pitch:
      "Vos producteurs sous contrat suivis sur le terrain, la production estimée avant la récolte et l'origine de vos achats tracée.",
    outcomes: [
      "Des volumes prévus pour planifier l'usine et la logistique",
      "Des producteurs sous contrat suivis visite après visite",
      "L'origine de chaque achat rattachée à des parcelles",
    ],
    features: [
      "Registre des producteurs et des parcelles sous contrat",
      "Application terrain pour vos agents",
      "Estimation de la production par parcelle et par zone",
      "Diagnostic par photo validé par des agronomes",
      "Récoltes pesées et historique des traitements",
      "Accès pour vos coopératives et vos banques partenaires",
    ],
    terms: [
      ["Durée", "Par campagne, renouvelable"],
      ["Mise en place", "Enrôlement du bassin d'approvisionnement"],
      ["Option", "Intégrations avec vos logiciels"],
    ],
    more: { to: "/agro-industriels", label: "Voir la solution agro-industriels" },
  },
  {
    id: "financement",
    brand: "Kóolute",
    meaning: "la confiance",
    icon: Banknote,
    name: "Financement (SFA)",
    who: "Banques, IMF et assureurs agricoles",
    pitch:
      "Le score de fiabilité SFA et des dossiers vérifiables sur les producteurs et les coopératives que vous financez ou assurez.",
    outcomes: [
      "Des décisions de crédit appuyées sur le terrain",
      "Un portefeuille agricole suivi en continu",
      "Des sinistres instruits avec la météo et les constats",
    ],
    features: [
      "Score SFA expliqué et historisé",
      "Portefeuille agricole par coopérative",
      "Dossiers de crédit documentés",
      "Appui à l'instruction des sinistres",
      "Partage des données avec l'accord du producteur",
      "Exports pour vos outils internes",
    ],
    terms: [
      ["Durée", "Licence annuelle ou par dossier"],
      ["Mise en place", "Paramétrage avec vos équipes risques"],
      ["Données", "Partagées avec consentement"],
    ],
    more: { to: "/finance", label: "Voir la solution finance" },
  },
];

const OPTIONS: { icon: LucideIcon; label: string; text: string }[] = [
  {
    icon: Workflow,
    label: "Intégrations et automatisations",
    text: "Liens avec votre ERP ou vos tableaux, paiement des producteurs à partir des pesées, rapports envoyés automatiquement.",
  },
  {
    icon: MessageSquareText,
    label: "SMS et messages vocaux",
    text: "Alertes, rappels et conseils aux producteurs, même sans smartphone.",
  },
  {
    icon: GraduationCap,
    label: "Formation et accompagnement",
    text: "Formation de nouveaux agents et accompagnement terrain au-delà de la mise en place.",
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

const AFTER = [
  ["Vous choisissez une offre", "Le formulaire s'ouvre avec l'offre déjà indiquée."],
  ["Nous vous appelons", "Zone, cultures, nombre de producteurs : nous cadrons votre besoin."],
  ["Vous recevez une proposition", "Le périmètre, le calendrier de mise en place et le devis."],
  ["Nous déployons", "Enrôlement des parcelles, formation des agents, démarrage du suivi."],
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
                Une offre pour chaque organisation agricole.
              </h1>
              <p className="mt-6 max-w-2xl text-lg leading-relaxed text-on-dark-soft">
                Cinq offres aux noms wolof, pensées pour chaque organisation agricole. Choisissez la
                vôtre : nous vous recontactons pour la mettre en place sur vos producteurs. Le
                producteur, lui, ne paie jamais.
              </p>
            </Reveal>
            <nav aria-label="Offres" className="mt-10 flex flex-wrap gap-2">
              {OFFERS.map((o) => (
                <a
                  key={o.id}
                  href={`#${o.id}`}
                  className="inline-flex items-center gap-2 rounded-full bg-on-dark/10 px-4 py-2 text-sm font-semibold ring-1 ring-line-dark transition hover:bg-on-dark/15"
                >
                  <o.icon className="size-4 text-sun" aria-hidden /> {o.brand}
                  <span className="font-normal text-on-dark-soft">· {o.name}</span>
                </a>
              ))}
            </nav>
          </div>
        </section>

        <section className="bg-paper px-5 py-16 md:px-10 md:py-24">
          <div className="mx-auto max-w-[88rem] space-y-6">
            {OFFERS.map((o) => (
              <Reveal key={o.id}>
                <article
                  id={o.id}
                  className={
                    o.highlight
                      ? "grid scroll-mt-28 gap-8 rounded-[2rem] bg-forest p-7 text-on-dark md:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-14"
                      : "grid scroll-mt-28 gap-8 rounded-[2rem] bg-mist p-7 ring-1 ring-border md:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-14"
                  }
                >
                  <div className="flex flex-col">
                    <div className="flex flex-wrap items-center gap-3">
                      <span
                        className={
                          o.highlight
                            ? "grid size-12 place-items-center rounded-2xl bg-sun text-sun-foreground"
                            : "grid size-12 place-items-center rounded-2xl bg-leaf-soft text-leaf"
                        }
                      >
                        <o.icon className="size-6" aria-hidden />
                      </span>
                      {o.highlight ? (
                        <span className="rounded-full bg-sun px-3 py-1 text-xs font-semibold text-sun-foreground">
                          {o.highlight}
                        </span>
                      ) : null}
                    </div>
                    <h2 className="mt-6 text-4xl md:text-5xl">{o.brand}</h2>
                    <p
                      className={
                        o.highlight
                          ? "mt-2 text-sm text-on-dark-soft"
                          : "mt-2 text-sm text-ink-soft"
                      }
                    >
                      Offre {o.name} · <em>« {o.meaning} »</em> en wolof
                    </p>
                    <p
                      className={
                        o.highlight
                          ? "mt-1 text-sm text-sun"
                          : "mt-1 text-sm font-semibold text-leaf"
                      }
                    >
                      {o.who}
                    </p>
                    <p
                      className={
                        o.highlight
                          ? "mt-5 text-lg leading-relaxed text-on-dark-soft"
                          : "mt-5 text-lg leading-relaxed text-ink-soft"
                      }
                    >
                      {o.pitch}
                    </p>
                    <p className="mt-7 text-sm font-semibold">Ce que vous obtenez</p>
                    <ul className="mt-3 space-y-2.5">
                      {o.outcomes.map((it) => (
                        <li key={it} className="flex gap-2.5 leading-snug">
                          <Check
                            className={
                              o.highlight
                                ? "mt-0.5 size-5 shrink-0 text-sun"
                                : "mt-0.5 size-5 shrink-0 text-leaf"
                            }
                            aria-hidden
                          />
                          <span className={o.highlight ? "text-on-dark" : "text-forest"}>{it}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-auto flex flex-wrap items-center gap-x-6 gap-y-3 pt-9">
                      <a
                        href={offerUrl(o.id)}
                        className={
                          o.highlight
                            ? "group inline-flex h-[3.4rem] items-center gap-4 rounded-full bg-sun py-1.5 pr-1.5 pl-6 font-semibold text-sun-foreground shadow-pill transition-transform hover:-translate-y-0.5"
                            : "group inline-flex h-[3.4rem] items-center gap-4 rounded-full bg-forest py-1.5 pr-1.5 pl-6 font-semibold text-on-dark shadow-pill transition-transform hover:-translate-y-0.5"
                        }
                      >
                        Choisir cette offre
                        <span className="grid size-10 place-items-center rounded-full bg-leaf text-on-dark">
                          <ArrowRight
                            className="size-4 transition-transform group-hover:translate-x-0.5"
                            aria-hidden
                          />
                        </span>
                      </a>
                      {o.more ? (
                        <Link
                          to={o.more.to}
                          className={
                            o.highlight
                              ? "text-sm font-semibold text-on-dark-soft underline-offset-4 hover:text-sun hover:underline"
                              : "text-sm font-semibold text-forest underline-offset-4 hover:underline"
                          }
                        >
                          {o.more.label}
                        </Link>
                      ) : (
                        <a
                          href={DEMO_URL}
                          className="text-sm font-semibold text-on-dark-soft underline-offset-4 hover:text-sun hover:underline"
                        >
                          Voir d'abord une démo
                        </a>
                      )}
                    </div>
                  </div>

                  <div
                    className={
                      o.highlight
                        ? "rounded-[1.5rem] bg-forest-deep/60 p-6 ring-1 ring-line-dark md:p-8"
                        : "rounded-[1.5rem] bg-paper p-6 ring-1 ring-border md:p-8"
                    }
                  >
                    <p className="text-sm font-semibold">Fonctionnalités incluses</p>
                    <ul className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
                      {o.features.map((it) => (
                        <li key={it} className="flex gap-2.5 text-[0.95rem] leading-snug">
                          <span
                            aria-hidden
                            className={
                              o.highlight
                                ? "mt-2 size-1.5 shrink-0 rounded-full bg-sun"
                                : "mt-2 size-1.5 shrink-0 rounded-full bg-leaf"
                            }
                          />
                          <span className={o.highlight ? "text-on-dark" : "text-forest"}>{it}</span>
                        </li>
                      ))}
                    </ul>
                    <dl
                      className={
                        o.highlight
                          ? "mt-7 grid gap-4 border-t border-line-dark pt-6 sm:grid-cols-3"
                          : "mt-7 grid gap-4 border-t border-border pt-6 sm:grid-cols-3"
                      }
                    >
                      {o.terms.map(([k, v]) => (
                        <div key={k}>
                          <dt
                            className={
                              o.highlight ? "text-xs text-on-dark-soft" : "text-xs text-ink-soft"
                            }
                          >
                            {k}
                          </dt>
                          <dd className="mt-1 text-sm font-semibold leading-snug">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        <section className="bg-mist px-5 py-16 md:px-10 md:py-24">
          <div className="mx-auto max-w-[88rem]">
            <Reveal className="max-w-3xl">
              <Eyebrow>Services et options</Eyebrow>
              <h2 className="mt-5 text-4xl leading-[1.05] md:text-5xl">
                Complétez votre offre selon vos besoins.
              </h2>
              <p className="mt-5 text-lg leading-relaxed text-ink-soft">
                Ces services s'ajoutent à n'importe quelle offre.
              </p>
            </Reveal>
            <ul className="mt-12 grid gap-3 md:grid-cols-3">
              {OPTIONS.map((s, i) => (
                <Reveal
                  as="li"
                  key={s.label}
                  delay={i * 60}
                  className="rounded-[1.4rem] bg-forest p-7 text-on-dark"
                >
                  <s.icon className="size-6 text-sun" aria-hidden />
                  <p className="mt-4 font-display text-xl">{s.label}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-on-dark-soft">{s.text}</p>
                </Reveal>
              ))}
            </ul>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
          <div className="mx-auto max-w-[88rem]">
            <Reveal className="max-w-3xl">
              <Eyebrow>Après votre choix</Eyebrow>
              <h2 className="mt-5 text-4xl leading-[1.05] md:text-5xl">
                Comment se passe la mise en place.
              </h2>
              <p className="mt-5 text-lg leading-relaxed text-ink-soft">
                Chaque offre est proposée sur devis, selon le nombre de producteurs, la zone et les
                services choisis.
              </p>
            </Reveal>
            <ol className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {AFTER.map(([t, d], i) => (
                <Reveal
                  as="li"
                  key={t}
                  delay={i * 70}
                  className="rounded-[1.5rem] bg-mist p-6 ring-1 ring-border"
                >
                  <span className="grid size-9 place-items-center rounded-full bg-forest font-semibold text-on-dark tabular-nums">
                    {i + 1}
                  </span>
                  <p className="mt-5 font-display text-xl text-forest">{t}</p>
                  <p className="mt-1.5 leading-relaxed text-ink-soft">{d}</p>
                </Reveal>
              ))}
            </ol>
          </div>
        </section>

        <FinalCta title="Vous hésitez entre deux offres ? Parlons-en." />
      </main>
      <Footer />
    </>
  );
}
