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
import { bi, useI18n } from "@/i18n";

const CARDS = [
  {
    to: "/cooperatives" as const,
    icon: Users,
    who: bi("Coopératives", "Cooperatives"),
    promise: bi("Sachez ce que vos membres vont produire.", "Know what your members will produce."),
    gains: [
      bi(
        "Un registre à jour des membres et des parcelles",
        "An up-to-date register of members and plots",
      ),
      bi(
        "La campagne suivie jusqu'à la récolte pesée",
        "The season tracked through to the weighed harvest",
      ),
      bi(
        "Une production à montrer aux acheteurs et à la banque",
        "Production you can show to buyers and the bank",
      ),
    ],
  },
  {
    to: "/agro-industriels" as const,
    icon: Factory,
    who: bi("Agro-industriels", "Agribusinesses"),
    promise: bi("Sécurisez votre approvisionnement.", "Secure your supply."),
    gains: [
      bi(
        "Les producteurs sous contrat suivis sur le terrain",
        "Contract farmers monitored in the field",
      ),
      bi("Une production estimée avant la récolte", "Production estimated before harvest"),
      bi("L'origine des achats rattachée aux parcelles", "The origin of purchases linked to plots"),
    ],
  },
  {
    to: "/ong" as const,
    icon: HandHeart,
    who: bi("ONG et programmes", "NGOs and programmes"),
    promise: bi(
      "Des rapports bailleurs que vous pouvez défendre.",
      "Donor reports you can stand behind.",
    ),
    gains: [
      bi("Des indicateurs calculés depuis le terrain", "Indicators calculated from field data"),
      bi(
        "Un rapport figé, exportable en PDF et en Excel",
        "A locked report, exportable to PDF and Excel",
      ),
      bi("Des données protégées, petits effectifs masqués", "Protected data, small groups hidden"),
    ],
  },
  {
    to: "/institutions" as const,
    icon: Landmark,
    who: bi("Institutions et bailleurs", "Institutions and donors"),
    promise: bi("Voyez ce que vous financez.", "See what you are funding."),
    gains: [
      bi("Des parcelles identifiées par AgroID", "Plots identified by AgroID"),
      bi(
        "Les programmes suivis coopérative par coopérative",
        "Programmes tracked cooperative by cooperative",
      ),
      bi("Un référentiel commun à tous les partenaires", "A shared reference for all partners"),
    ],
  },
  {
    to: "/finance" as const,
    icon: Banknote,
    who: bi("Banques, IMF et assureurs", "Banks, MFIs and insurers"),
    promise: bi("Financez sur des données vérifiables.", "Lend on verifiable data."),
    gains: [
      bi("Un score SFA expliqué pour chaque producteur", "An explained SFA score for every farmer"),
      bi("Des dossiers de crédit documentés", "Documented loan files"),
      bi(
        "Des sinistres appuyés par la météo et les constats",
        "Claims backed by weather data and field reports",
      ),
    ],
  },
];

const PRODUCER = [
  {
    icon: Camera,
    text: bi(
      "Un diagnostic par simple photo, confirmé par un agronome.",
      "Diagnosis from a simple photo, confirmed by an agronomist.",
    ),
  },
  {
    icon: CloudRain,
    text: bi(
      "Des alertes météo et des conseils, dans l'app ou par SMS.",
      "Weather alerts and advice, in the app or by SMS.",
    ),
  },
  {
    icon: IdCard,
    text: bi(
      "Une carte AgroID et un historique qui ouvrent la porte au crédit.",
      "An AgroID card and a track record that open the door to credit.",
    ),
  },
];

/** Accueil : ce que chaque acteur y gagne, puis le producteur (lot Site 3c). */
export function Audiences() {
  const { tr, t, lp } = useI18n();
  return (
    <section id="pour-qui" className="scroll-mt-24 bg-mist px-5 py-20 md:px-10 md:py-28">
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="mx-auto max-w-3xl text-center">
          <Eyebrow className="justify-center">
            {tr("Ce que chacun y gagne", "What each organisation gains")}
          </Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.05] md:text-5xl">
            {tr(
              "Une même donnée de terrain, utile à chaque organisation.",
              "The same field data, useful to every organisation.",
            )}
          </h2>
        </Reveal>
        <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {CARDS.map((c, i) => (
            <Reveal key={c.to} delay={i * 80}>
              <Link
                to={lp(c.to)}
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
                <span className="mt-7 text-sm font-semibold text-leaf">{t(c.who)}</span>
                <span className="mt-2 font-display text-2xl leading-tight text-forest">
                  {t(c.promise)}
                </span>
                <span className="mt-5 space-y-2.5">
                  {c.gains.map((g) => (
                    <span key={t(g)} className="flex gap-2.5 text-sm leading-snug text-ink-soft">
                      <Check className="mt-0.5 size-4 shrink-0 text-leaf" aria-hidden />
                      {t(g)}
                    </span>
                  ))}
                </span>
              </Link>
            </Reveal>
          ))}
        </div>

        <Reveal className="mt-4 grid gap-6 rounded-[1.75rem] bg-forest p-7 text-on-dark md:p-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.6fr)] lg:items-center">
          <div>
            <p className="text-sm font-semibold text-sun">
              {tr("Et pour le producteur", "And for the farmer")}
            </p>
            <p className="mt-2 font-display text-3xl leading-tight">
              {tr(
                "Un agronome dans la poche, même sans smartphone.",
                "An agronomist in your pocket, even without a smartphone.",
              )}
            </p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-3">
            {PRODUCER.map((p) => (
              <li key={t(p.text)} className="rounded-2xl bg-on-dark/5 p-5 ring-1 ring-line-dark">
                <p.icon className="size-6 text-sun" aria-hidden />
                <p className="mt-4 leading-relaxed text-on-dark">{t(p.text)}</p>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
