import {
  ArrowRight,
  Brain,
  Cloud,
  Fingerprint,
  Gauge,
  MessageCircle,
  Radar,
  type LucideIcon,
} from "lucide-react";
import faryLogo from "@/assets/brand/fary_tts_logo.png.asset.json";
import { cn } from "@/lib/utils";
import { Eyebrow, Reveal } from "@/components/landing/shared";
import { useDict } from "@/i18n";

/** Modules de la feuille de route, pas encore livrés (lot Site 3b). */
const STATUS: Record<string, string> = { AgroShield: "En préparation", SFA: "En déploiement" };

type Item = { icon: LucideIcon; name: string; role: string; text: string; core?: boolean };

const LAYERS: { title: string; subtitle: string; items: Item[] }[] = [
  {
    title: "Le terrain",
    subtitle: "Capter et identifier",
    items: [
      {
        icon: Radar,
        name: "AgroShield",
        role: "Capter",
        text: "La surveillance et la collecte de données agricoles directement sur le terrain.",
      },
      {
        icon: Fingerprint,
        name: "AgroID",
        role: "Identifier",
        text: "L'identité numérique unique de chaque parcelle : géolocalisation, historique et traçabilité.",
        core: true,
      },
    ],
  },
  {
    title: "La donnée",
    subtitle: "Centraliser et analyser",
    items: [
      {
        icon: Cloud,
        name: "PEST AI Cloud",
        role: "Centraliser",
        text: "Collecte, centralisation, traitement et valorisation des données agricoles.",
      },
      {
        icon: Brain,
        name: "PEST AI Intelligence",
        role: "Analyser",
        text: "L'IA et les données au service d'analyses et de recommandations agricoles.",
      },
    ],
  },
  {
    title: "La valeur",
    subtitle: "Financer et restituer",
    items: [
      {
        icon: Gauge,
        name: "SFA",
        role: "Financer",
        text: "Un score de fiabilité agricole dynamique qui structure les informations utiles au financement et à l'assurance.",
      },
      {
        icon: MessageCircle,
        name: "Fary",
        role: "Restituer",
        text: "La voix de PEST AI : les conseils lus en wolof dans l'application du producteur,.",
      },
    ],
  },
];

const COMP_EN: Record<string, string> = {
  "En préparation": "In preparation",
  "En déploiement": "Rolling out",
  "Le terrain": "The field",
  "Capter et identifier": "Capture and identify",
  Capter: "Capture",
  "La surveillance et la collecte de données agricoles directement sur le terrain.":
    "Monitoring and collecting agricultural data directly in the field.",
  Identifier: "Identify",
  "L'identité numérique unique de chaque parcelle : géolocalisation, historique et traçabilité.":
    "The unique digital identity of every plot: location, history and traceability.",
  "La donnée": "The data",
  "Centraliser et analyser": "Centralise and analyse",
  Centraliser: "Centralise",
  "Collecte, centralisation, traitement et valorisation des données agricoles.":
    "Collection, centralisation, processing and use of agricultural data.",
  Analyser: "Analyse",
  "L'IA et les données au service d'analyses et de recommandations agricoles.":
    "AI and data powering agricultural analysis and recommendations.",
  "La valeur": "The value",
  "Financer et restituer": "Finance and deliver",
  Financer: "Finance",
  "Un score de fiabilité agricole dynamique qui structure les informations utiles au financement et à l'assurance.":
    "A dynamic agricultural reliability score that structures the information lenders and insurers need.",
  Restituer: "Deliver",
  "La voix de PEST AI : les conseils lus en wolof dans l'application du producteur,.":
    "The voice of PEST AI: advice read aloud in Wolof in the farmer's app.",
  "Le socle de PEST AI OS": "The foundation of PEST AI OS",
  "Logo Fary TTS": "Fary TTS logo",
  "Une plateforme, plusieurs capacités": "One platform, several capabilities",
  "Six capacités complémentaires,": "Six complementary capabilities,",
  "un seul écosystème.": "one ecosystem.",
  "Chaque brique alimente les autres : ce qui est capté au champ devient une identité, une analyse, puis une décision.":
    "Each building block feeds the others: what is captured in the field becomes an identity, an analysis, then a decision.",
  "relie les six capacités dans une seule plateforme.":
    "brings the six capabilities together in one platform.",
  "Terrain → Donnée → Valeur": "Field → Data → Value",
};

function Card({ it }: { it: Item }) {
  const L = useDict(COMP_EN);
  return (
    <article
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-[1.5rem] p-6 transition-all duration-300 hover:-translate-y-1 md:p-7",
        it.core
          ? "bg-sun text-sun-foreground shadow-soft"
          : "border border-on-dark/10 bg-on-dark/[0.04] text-on-dark hover:border-leaf/50 hover:bg-on-dark/[0.07]",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <span
          className={cn(
            "grid h-12 w-12 shrink-0 place-items-center rounded-2xl transition-transform duration-300 group-hover:scale-110",
            it.core
              ? "bg-forest-deep text-sun"
              : it.name === "Fary"
                ? "bg-paper"
                : "bg-leaf/15 text-leaf-glow",
          )}
        >
          {it.name === "Fary" ? (
            <img
              src={faryLogo.url}
              alt={L("Logo Fary TTS")}
              width={40}
              height={40}
              className="h-9 w-9 object-contain"
              loading="lazy"
            />
          ) : (
            <it.icon className="h-5 w-5" />
          )}
        </span>
        <span
          className={cn(
            "rounded-full px-3 py-1 text-[0.7rem] font-semibold tracking-[0.16em] uppercase",
            it.core ? "bg-forest-deep/10" : "bg-on-dark/5 text-sun",
          )}
        >
          {L(it.role)}
        </span>
      </div>
      <h3 className="mt-8 flex flex-wrap items-center gap-3 text-2xl leading-tight">
        {it.name}
        {STATUS[it.name] ? (
          <span className="rounded-full border border-current/30 px-2.5 py-0.5 text-xs font-semibold normal-case opacity-80">
            {L(STATUS[it.name] ?? "")}
          </span>
        ) : null}
      </h3>
      <p className={cn("mt-2 leading-relaxed", it.core ? "opacity-80" : "text-on-dark-soft")}>
        {L(it.text)}
      </p>
      {it.core && (
        <p className="mt-5 text-xs font-semibold tracking-[0.16em] uppercase">
          {L("Le socle de PEST AI OS")}
        </p>
      )}
    </article>
  );
}

export function ProductComponents() {
  const L = useDict(COMP_EN);
  return (
    <section
      id="composants"
      className="relative scroll-mt-20 overflow-hidden bg-forest-deep px-5 py-20 text-on-dark md:px-10 md:py-32"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-[30rem] w-[60rem] -translate-x-1/2 rounded-full bg-leaf/20 blur-3xl"
      />
      <div className="relative mx-auto max-w-[88rem]">
        <Reveal className="mx-auto max-w-3xl text-center">
          <Eyebrow tone="light" className="justify-center">
            {L("Une plateforme, plusieurs capacités")}
          </Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.05] md:text-6xl">
            {L("Six capacités complémentaires,")}{" "}
            <span className="text-sun">{L("un seul écosystème.")}</span>
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-on-dark-soft">
            {L(
              "Chaque brique alimente les autres : ce qui est capté au champ devient une identité, une analyse, puis une décision.",
            )}
          </p>
        </Reveal>

        <div className="mt-16 grid gap-6 lg:grid-cols-[1fr_auto_1fr_auto_1fr] lg:gap-4">
          {LAYERS.map((layer, li) => (
            <div key={layer.title} className="contents">
              <Reveal
                delay={li * 120}
                className="flex flex-col rounded-[2rem] border border-on-dark/10 bg-forest/60 p-3 backdrop-blur-sm"
              >
                <div className="flex items-baseline justify-between px-4 pt-4 pb-5">
                  <h3 className="text-xl">{L(layer.title)}</h3>
                  <span className="text-sm text-on-dark-soft">{L(layer.subtitle)}</span>
                </div>
                <div className="grid flex-1 gap-3">
                  {layer.items.map((it) => (
                    <Card key={it.name} it={it} />
                  ))}
                </div>
              </Reveal>
              {li < LAYERS.length - 1 && (
                <div aria-hidden className="flex items-center justify-center">
                  <span className="grid h-10 w-10 rotate-90 place-items-center rounded-full border border-leaf/40 bg-forest-deep text-leaf-glow lg:rotate-0">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>

        <Reveal delay={200}>
          <div className="mt-6 flex flex-col items-center justify-between gap-4 rounded-[2rem] border border-leaf/30 bg-leaf/10 px-6 py-5 text-center sm:flex-row sm:text-left md:px-8">
            <p className="text-lg">
              <span className="font-semibold text-sun">PEST AI OS</span>{" "}
              {L("relie les six capacités dans une seule plateforme.")}
            </p>
            <span className="text-sm tracking-[0.16em] text-on-dark-soft uppercase">
              {L("Terrain → Donnée → Valeur")}
            </span>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
