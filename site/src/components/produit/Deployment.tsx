import {
  Code2,
  FileSpreadsheet,
  FileUp,
  GraduationCap,
  LifeBuoy,
  MessageSquareText,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import { Eyebrow, Reveal } from "@/components/landing/shared";

const INTEGRATION: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Code2,
    title: "API documentée",
    text: "Une API sécurisée et documentée pour relier PEST AI OS aux systèmes d'information des partenaires.",
  },
  {
    icon: FileSpreadsheet,
    title: "Exports",
    text: "Rapports au bailleur en PDF et Excel, exports des registres et des campagnes.",
  },
  {
    icon: FileUp,
    title: "Imports",
    text: "Reprise d'un registre existant : Excel, CSV, KML. Les contours importés restent à confirmer sur le terrain.",
  },
  {
    icon: WifiOff,
    title: "Hors réseau",
    text: "Les applications mobiles fonctionnent sans connexion ; tout se synchronise au retour du réseau.",
  },
  {
    icon: MessageSquareText,
    title: "SMS et voix",
    text: "Conseils par SMS aux producteurs qui l'ont accepté, et voix en wolof dans l'application.",
  },
];

const STEPS = [
  {
    title: "Cadrage et contrat",
    text: "Offre, durée en saisons, coopératives ou programme concernés, objectifs chiffrés.",
  },
  {
    title: "Ouverture",
    text: "Depuis sa console, PEST AI ouvre l'espace et affecte l'équipe : gérant, agronome référent, agents terrain.",
  },
  {
    title: "Enrôlement",
    text: "Les agents enrôlent les producteurs et tracent les parcelles ; chaque parcelle reçoit son AgroID.",
  },
  {
    title: "Campagne accompagnée",
    text: "Itinéraires suivis, conseils, diagnostics, récoltes confirmées, puis bilan et rapports.",
  },
];

/** Page Produit : intégration aux outils existants et démarrage d'un déploiement. */
export function Deployment() {
  return (
    <section id="deploiement" className="scroll-mt-24 bg-paper px-5 py-20 md:px-10 md:py-28">
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="max-w-3xl">
          <Eyebrow>Intégration et déploiement</Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.05] md:text-5xl">
            S'intègre à vos outils, démarre en quatre étapes.
          </h2>
        </Reveal>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {INTEGRATION.map((it, i) => (
            <Reveal
              key={it.title}
              delay={i * 80}
              className="rounded-[1.5rem] bg-mist/70 p-6 ring-1 ring-border"
            >
              <span className="grid size-11 place-items-center rounded-full bg-forest text-on-dark">
                <it.icon className="size-5" aria-hidden />
              </span>
              <h3 className="mt-5 text-lg">{it.title}</h3>
              <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-soft">{it.text}</p>
            </Reveal>
          ))}
        </div>

        <Reveal className="mt-6 rounded-[2rem] bg-forest-deep p-6 text-on-dark md:p-10">
          <p className="text-sm font-semibold text-sun">
            Le démarrage d'une coopérative ou d'un programme
          </p>
          <ol className="mt-8 grid gap-6 md:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative">
                <span className="flex items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-sun font-semibold text-sun-foreground tabular-nums">
                    {i + 1}
                  </span>
                  {i < STEPS.length - 1 && (
                    <span aria-hidden className="hidden h-px flex-1 bg-line-dark md:block" />
                  )}
                </span>
                <h3 className="mt-5 text-xl">{s.title}</h3>
                <p className="mt-2 leading-relaxed text-on-dark-soft">{s.text}</p>
              </li>
            ))}
          </ol>
          <div className="mt-10 grid gap-4 border-t border-line-dark pt-8 md:grid-cols-2">
            <p className="flex gap-3 leading-relaxed text-on-dark-soft">
              <GraduationCap className="mt-0.5 size-5 shrink-0 text-sun" aria-hidden />
              Formation des agents terrain, des gérants et des équipes d'ONG, sur le terrain et à
              distance.
            </p>
            <p className="flex gap-3 leading-relaxed text-on-dark-soft">
              <LifeBuoy className="mt-0.5 size-5 shrink-0 text-sun" aria-hidden />
              Accompagnement pendant toute la campagne par l'agronome référent et l'équipe PEST AI.
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
