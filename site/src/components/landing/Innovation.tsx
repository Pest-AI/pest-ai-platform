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

const DIAGNOSTIC: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Camera,
    title: "La photo",
    text: "L'agent ou le producteur photographie la plante malade, au champ.",
  },
  {
    icon: Sparkles,
    title: "L'analyse IA",
    text: "L'IA compare la photo aux maladies et ravageurs connus pour cette culture, dans cette zone.",
  },
  {
    icon: BadgeCheck,
    title: "L'agronome",
    text: "Un agronome PEST AI valide ou corrige : rien n'est envoyé sans son accord.",
  },
  {
    icon: MessageSquareText,
    title: "Le conseil",
    text: "La conduite à tenir part vers le producteur, avec le suivi du traitement.",
  },
];

const CAPABILITIES: { icon: LucideIcon; title: string; text: string; status?: string }[] = [
  {
    icon: FlaskConical,
    title: "Analyse du sol",
    text: "Mesures au kit de terrain ou en laboratoire, comparées à des seuils agronomiques, pour conseiller les apports de chaque parcelle.",
  },
  {
    icon: Fingerprint,
    title: "AgroID et contrôle des contours",
    text: "Chaque contour relevé au GPS est vérifié : surface plausible, précision, chevauchement avec une autre parcelle.",
  },
  {
    icon: CloudSun,
    title: "Météo et alertes de zone",
    text: "Prévisions météo locales et alertes du jour envoyées aux producteurs, dans l'app ou par SMS ; alertes de zone émises par les agronomes.",
  },
  {
    icon: Satellite,
    title: "Suivi satellite",
    text: "Vigueur de la végétation et stress hydrique de chaque parcelle, à chaque passage Sentinel-2 ; les recommandations sont validées par un agronome.",
    status: "En déploiement",
  },
  {
    icon: AudioLines,
    title: "Fary, la voix",
    text: "Les conseils lus à voix haute en wolof dans l'application du producteur, pour ceux qui ne lisent pas.",
  },
  {
    icon: Radar,
    title: "AgroShield",
    text: "Stations de mesure au champ pour donner l'alerte avant que les dégâts ne soient visibles.",
    status: "En préparation",
  },
];

/** Accueil : l'innovation, expliquée simplement (lot Site 3b). */
export function Innovation() {
  return (
    <section
      id="innovation"
      className="scroll-mt-24 bg-ink-corner px-5 py-20 text-on-dark md:px-10 md:py-28"
    >
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="max-w-3xl">
          <Eyebrow tone="light">L'innovation</Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.05] md:text-6xl">
            L'intelligence artificielle, sous le contrôle de nos agronomes.
          </h2>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-on-dark-soft">
            Une base de connaissances sur les maladies, les ravageurs et les sols de la Vallée du
            fleuve Sénégal, tenue par l'équipe agronomique de PEST AI. L'IA s'en sert ; les
            agronomes décident.
          </p>
        </Reveal>

        <Reveal className="mt-14 rounded-[1.75rem] border border-line-dark bg-on-dark/[0.04] p-6 md:p-10">
          <p className="text-sm font-semibold text-sun">Le diagnostic photo, en quatre temps</p>
          <ol className="mt-8 grid gap-6 md:grid-cols-4 md:gap-4">
            {DIAGNOSTIC.map((d, i) => (
              <li key={d.title} className="relative">
                <span className="flex items-center gap-3">
                  <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-sun text-sun-foreground">
                    <d.icon className="size-5" aria-hidden />
                  </span>
                  {i < DIAGNOSTIC.length - 1 ? (
                    <ArrowRight className="hidden size-5 text-on-dark-soft md:block" aria-hidden />
                  ) : null}
                </span>
                <h3 className="mt-5 text-xl">
                  {i + 1}. {d.title}
                </h3>
                <p className="mt-2 leading-relaxed text-on-dark-soft">{d.text}</p>
              </li>
            ))}
          </ol>
        </Reveal>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CAPABILITIES.map((c, i) => (
            <Reveal
              key={c.title}
              delay={i * 80}
              className="rounded-[1.5rem] border border-line-dark p-6"
            >
              <span className="grid size-11 place-items-center rounded-full bg-on-dark/10 text-sun">
                <c.icon className="size-5" aria-hidden />
              </span>
              <h3 className="mt-6 text-lg leading-snug">{c.title}</h3>
              {c.status ? (
                <span className="mt-2 inline-block rounded-full border border-line-dark px-2.5 py-0.5 text-xs font-semibold text-on-dark-soft">
                  {c.status}
                </span>
              ) : null}
              <p className="mt-3 text-[0.95rem] leading-relaxed text-on-dark-soft">{c.text}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
