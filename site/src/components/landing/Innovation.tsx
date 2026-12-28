import {
  ArrowRight,
  AudioLines,
  BadgeCheck,
  Camera,
  CloudSun,
  FlaskConical,
  Fingerprint,
  MessageSquareText,
  Radar,
  Satellite,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { Eyebrow, Reveal } from "./shared";
import { bi, useI18n, type Tx } from "@/i18n";

const DIAGNOSTIC: { icon: LucideIcon; title: Tx; text: Tx }[] = [
  {
    icon: Camera,
    title: bi("La photo", "The photo"),
    text: bi(
      "L'agent ou le producteur photographie la plante malade, au champ.",
      "The agent or farmer photographs the diseased plant in the field.",
    ),
  },
  {
    icon: Sparkles,
    title: bi("L'analyse IA", "AI analysis"),
    text: bi(
      "L'IA compare la photo aux maladies et ravageurs connus pour cette culture, dans cette zone.",
      "The AI compares the photo with the diseases and pests known for this crop in this area.",
    ),
  },
  {
    icon: BadgeCheck,
    title: bi("L'agronome", "The agronomist"),
    text: bi(
      "Un agronome PEST AI valide ou corrige : rien n'est envoyé sans son accord.",
      "A PEST AI agronomist validates or corrects it: nothing is sent without their approval.",
    ),
  },
  {
    icon: MessageSquareText,
    title: bi("Le conseil", "The advice"),
    text: bi(
      "La conduite à tenir part vers le producteur, avec le suivi du traitement.",
      "The recommended action goes to the farmer, with follow-up of the treatment.",
    ),
  },
];

const CAPABILITIES: { icon: LucideIcon; title: Tx; text: Tx; status?: Tx }[] = [
  {
    icon: FlaskConical,
    title: bi("Analyse du sol", "Soil analysis"),
    text: bi(
      "Mesures au kit de terrain ou en laboratoire, comparées à des seuils agronomiques, pour conseiller les apports de chaque parcelle.",
      "Field-kit or laboratory measurements, compared with agronomic thresholds, to advise on inputs for each plot.",
    ),
  },
  {
    icon: Fingerprint,
    title: bi("AgroID et contrôle des contours", "AgroID and boundary checks"),
    text: bi(
      "Chaque contour relevé au GPS est vérifié : surface plausible, précision, chevauchement avec une autre parcelle.",
      "Every GPS boundary is checked: plausible area, accuracy, overlap with another plot.",
    ),
  },
  {
    icon: CloudSun,
    title: bi("Météo et alertes de zone", "Weather and area alerts"),
    text: bi(
      "Prévisions météo locales et alertes du jour envoyées aux producteurs, dans l'app ou par SMS ; alertes de zone émises par les agronomes.",
      "Local weather forecasts and daily alerts sent to farmers in the app or by SMS; area alerts issued by agronomists.",
    ),
  },
  {
    icon: Satellite,
    title: bi("Suivi satellite", "Satellite monitoring"),
    text: bi(
      "Vigueur de la végétation et stress hydrique de chaque parcelle, à chaque passage Sentinel-2 ; les recommandations sont validées par un agronome.",
      "Vegetation vigour and water stress for each plot at every Sentinel-2 pass; recommendations are validated by an agronomist.",
    ),
    status: bi("En déploiement", "Rolling out"),
  },
  {
    icon: AudioLines,
    title: bi("Fary, la voix", "Fary, the voice"),
    text: bi(
      "Les conseils lus à voix haute en wolof dans l'application du producteur, pour ceux qui ne lisent pas.",
      "Advice read aloud in Wolof in the farmer's app, for those who cannot read.",
    ),
  },
  {
    icon: Radar,
    title: "AgroShield",
    text: bi(
      "Stations de mesure au champ pour donner l'alerte avant que les dégâts ne soient visibles.",
      "In-field measuring stations that raise the alarm before damage becomes visible.",
    ),
    status: bi("En préparation", "In preparation"),
  },
];

/** Accueil : l'innovation, expliquée simplement (lot Site 3b). */
export function Innovation() {
  const { tr, t } = useI18n();
  return (
    <section
      id="innovation"
      className="scroll-mt-24 bg-ink-corner px-5 py-20 text-on-dark md:px-10 md:py-28"
    >
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="mx-auto max-w-3xl text-center">
          <Eyebrow tone="light" className="justify-center">
            {tr("L'innovation", "Innovation")}
          </Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.05] md:text-6xl">
            {tr(
              "L'intelligence artificielle, sous le contrôle de nos agronomes.",
              "Artificial intelligence, under the control of our agronomists.",
            )}
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-on-dark-soft">
            {tr(
              "Une base de connaissances sur les maladies, les ravageurs et les sols de la Vallée du fleuve Sénégal, tenue par l'équipe agronomique de PEST AI. L'IA s'en sert ; les agronomes décident.",
              "A knowledge base on the diseases, pests and soils of the Senegal River Valley, maintained by PEST AI's agronomy team. The AI uses it; the agronomists decide.",
            )}
          </p>
        </Reveal>

        <Reveal className="mt-14 rounded-[1.75rem] border border-line-dark bg-on-dark/[0.04] p-6 md:p-10">
          <p className="text-sm font-semibold text-sun">
            {tr("Le diagnostic photo, en quatre temps", "Photo diagnosis in four steps")}
          </p>
          <ol className="mt-8 grid gap-6 md:grid-cols-4 md:gap-4">
            {DIAGNOSTIC.map((d, i) => (
              <li key={t(d.title)} className="relative">
                <span className="flex items-center gap-3">
                  <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-sun text-sun-foreground">
                    <d.icon className="size-5" aria-hidden />
                  </span>
                  {i < DIAGNOSTIC.length - 1 ? (
                    <ArrowRight className="hidden size-5 text-on-dark-soft md:block" aria-hidden />
                  ) : null}
                </span>
                <h3 className="mt-5 text-xl">
                  {i + 1}. {t(d.title)}
                </h3>
                <p className="mt-2 leading-relaxed text-on-dark-soft">{t(d.text)}</p>
              </li>
            ))}
          </ol>
        </Reveal>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CAPABILITIES.map((c, i) => (
            <Reveal
              key={t(c.title)}
              delay={i * 80}
              className="rounded-[1.5rem] border border-line-dark p-6"
            >
              <span className="grid size-11 place-items-center rounded-full bg-on-dark/10 text-sun">
                <c.icon className="size-5" aria-hidden />
              </span>
              <h3 className="mt-6 text-lg leading-snug">{t(c.title)}</h3>
              {c.status ? (
                <span className="mt-2 inline-block rounded-full border border-line-dark px-2.5 py-0.5 text-xs font-semibold text-on-dark-soft">
                  {t(c.status)}
                </span>
              ) : null}
              <p className="mt-3 text-[0.95rem] leading-relaxed text-on-dark-soft">{t(c.text)}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
