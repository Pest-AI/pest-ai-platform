import { Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
  Banknote,
  Camera,
  Check,
  CloudRain,
  Factory,
  HandHeart,
  IdCard,
  Landmark,
  Users,
} from "lucide-react";
import { Eyebrow, Reveal } from "./shared";

const CARDS = [
  {
    to: "/cooperatives" as const,
    icon: Users,
    who: "Coopératives",
    promise: "Sachez ce que vos membres vont produire.",
    gains: [
      "Un registre à jour des membres et des parcelles",
      "La campagne suivie jusqu'à la récolte pesée",
      "Une production à montrer aux acheteurs et à la banque",
    ],
  },
  {
    to: "/agro-industriels" as const,
    icon: Factory,
    who: "Agro-industriels",
    promise: "Sécurisez votre approvisionnement.",
    gains: [
      "Les producteurs sous contrat suivis sur le terrain",
      "Une production estimée avant la récolte",
      "L'origine des achats rattachée aux parcelles",
    ],
  },
  {
    to: "/ong" as const,
    icon: HandHeart,
    who: "ONG et programmes",
    promise: "Des rapports bailleurs que vous pouvez défendre.",
    gains: [
      "Des indicateurs calculés depuis le terrain",
      "Un rapport figé, exportable en PDF et en Excel",
      "Des données protégées, petits effectifs masqués",
    ],
  },
  {
    to: "/institutions" as const,
    icon: Landmark,
    who: "Institutions et bailleurs",
    promise: "Voyez ce que vous financez.",
    gains: [
      "Des parcelles identifiées par AgroID",
      "Les programmes suivis coopérative par coopérative",
      "Un référentiel commun à tous les partenaires",
    ],
  },
  {
    to: "/finance" as const,
    icon: Banknote,
    who: "Banques, IMF et assureurs",
    promise: "Financez sur des données vérifiables.",
    gains: [
      "Un score SFA expliqué pour chaque producteur",
      "Des dossiers de crédit documentés",
      "Des sinistres appuyés par la météo et les constats",
    ],
  },
];

const PRODUCER = [
  { icon: Camera, text: "Un diagnostic par simple photo, confirmé par un agronome." },
  { icon: CloudRain, text: "Des alertes météo et des conseils, dans l'app ou par SMS." },
  { icon: IdCard, text: "Une carte AgroID et un historique qui ouvrent la porte au crédit." },
];

/** Accueil : ce que chaque acteur y gagne, puis le producteur (lot Site 3c). */
export function Audiences() {
  return (
    <section id="pour-qui" className="scroll-mt-24 bg-mist px-5 py-20 md:px-10 md:py-28">
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="max-w-3xl">
          <Eyebrow>Ce que chacun y gagne</Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.05] md:text-5xl">
            Une même donnée de terrain, utile à chaque organisation.
          </h2>
        </Reveal>
        <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {CARDS.map((c, i) => (
            <Reveal key={c.to} delay={i * 80}>
              <Link
                to={c.to}
                className="group flex h-full flex-col rounded-[1.75rem] bg-paper p-7 ring-1 ring-border transition hover:-translate-y-1 hover:ring-leaf/50"
              >
                <span className="flex items-center justify-between">
                  <span className="grid size-12 place-items-center rounded-2xl bg-leaf-soft text-leaf">
                    <c.icon className="size-6" aria-hidden />
                  </span>
                  <ArrowUpRight
                    className="size-5 text-ink-soft transition group-hover:text-forest"
                    aria-hidden
                  />
                </span>
                <span className="mt-7 text-sm font-semibold text-leaf">{c.who}</span>
                <span className="mt-2 font-display text-2xl leading-tight text-forest">
                  {c.promise}
                </span>
                <span className="mt-5 space-y-2.5">
                  {c.gains.map((g) => (
                    <span key={g} className="flex gap-2.5 text-sm leading-snug text-ink-soft">
                      <Check className="mt-0.5 size-4 shrink-0 text-leaf" aria-hidden />
                      {g}
                    </span>
                  ))}
                </span>
              </Link>
            </Reveal>
          ))}
        </div>

        <Reveal className="mt-4 grid gap-6 rounded-[1.75rem] bg-forest p-7 text-on-dark md:p-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.6fr)] lg:items-center">
          <div>
            <p className="text-sm font-semibold text-sun">Et pour le producteur</p>
            <p className="mt-2 font-display text-3xl leading-tight">
              Un agronome dans la poche, même sans smartphone.
            </p>
            <a
              href="#demo"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-sun px-5 py-2.5 text-sm font-semibold text-sun-foreground transition hover:brightness-105 focus-visible:ring-2 focus-visible:ring-on-dark focus-visible:outline-none"
            >
              Voir le diagnostic photo en action
            </a>
          </div>
          <ul className="grid gap-3 sm:grid-cols-3">
            {PRODUCER.map((p) => (
              <li key={p.text} className="rounded-2xl bg-on-dark/5 p-5 ring-1 ring-line-dark">
                <p.icon className="size-6 text-sun" aria-hidden />
                <p className="mt-4 leading-relaxed text-on-dark">{p.text}</p>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
