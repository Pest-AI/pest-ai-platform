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
import { useDict } from "@/i18n";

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

const DEPLOY_EN: Record<string, string> = {
  "API documentée": "Documented API",
  "Une API sécurisée et documentée pour relier PEST AI OS aux systèmes d'information des partenaires.":
    "A secure, documented API to connect PEST AI OS to partners' information systems.",
  Exports: "Exports",
  "Rapports au bailleur en PDF et Excel, exports des registres et des campagnes.":
    "Donor reports in PDF and Excel, exports of registers and seasons.",
  Imports: "Imports",
  "Reprise d'un registre existant : Excel, CSV, KML. Les contours importés restent à confirmer sur le terrain.":
    "Import of an existing register: Excel, CSV, KML. Imported boundaries still need to be confirmed in the field.",
  "Hors réseau": "Offline",
  "Les applications mobiles fonctionnent sans connexion ; tout se synchronise au retour du réseau.":
    "The mobile apps work without a connection; everything syncs when the network returns.",
  "SMS et voix": "SMS and voice",
  "Conseils par SMS aux producteurs qui l'ont accepté, et voix en wolof dans l'application.":
    "Advice by SMS for farmers who have agreed to it, and Wolof voice in the app.",
  "Cadrage et contrat": "Scoping and contract",
  "Offre, durée en saisons, coopératives ou programme concernés, objectifs chiffrés.":
    "Plan, duration in seasons, cooperatives or programme involved, quantified goals.",
  Ouverture: "Setup",
  "Depuis sa console, PEST AI ouvre l'espace et affecte l'équipe : gérant, agronome référent, agents terrain.":
    "From its console, PEST AI opens the workspace and assigns the team: manager, lead agronomist, field agents.",
  Enrôlement: "Enrolment",
  "Les agents enrôlent les producteurs et tracent les parcelles ; chaque parcelle reçoit son AgroID.":
    "Agents enrol farmers and map plots; each plot receives its AgroID.",
  "Campagne accompagnée": "Supported season",
  "Itinéraires suivis, conseils, diagnostics, récoltes confirmées, puis bilan et rapports.":
    "Crop plans followed, advice, diagnoses, confirmed harvests, then review and reports.",
  "Intégration et déploiement": "Integration and deployment",
  "S'intègre à vos outils, démarre en quatre étapes.": "Fits your tools, starts in four steps.",
  "Le démarrage d'une coopérative ou d'un programme": "Getting a cooperative or programme started",
  "Formation des agents terrain, des gérants et des équipes d'ONG, sur le terrain et à distance.":
    "Training for field agents, managers and NGO teams, in the field and remotely.",
  "Accompagnement pendant toute la campagne par l'agronome référent et l'équipe PEST AI.":
    "Support throughout the season from the lead agronomist and the PEST AI team.",
};

/** Page Produit : intégration aux outils existants et démarrage d'un déploiement. */
export function Deployment() {
  const L = useDict(DEPLOY_EN);
  return (
    <section id="deploiement" className="scroll-mt-24 bg-paper px-5 py-20 md:px-10 md:py-28">
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="mx-auto max-w-3xl text-center">
          <Eyebrow className="justify-center">{L("Intégration et déploiement")}</Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.05] md:text-5xl">
            {L("S'intègre à vos outils, démarre en quatre étapes.")}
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
              <h3 className="mt-5 text-lg">{L(it.title)}</h3>
              <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-soft">{L(it.text)}</p>
            </Reveal>
          ))}
        </div>

        <Reveal className="mt-6 rounded-[2rem] bg-forest-deep p-6 text-on-dark md:p-10">
          <p className="text-sm font-semibold text-sun">
            {L("Le démarrage d'une coopérative ou d'un programme")}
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
                <h3 className="mt-5 text-xl">{L(s.title)}</h3>
                <p className="mt-2 leading-relaxed text-on-dark-soft">{L(s.text)}</p>
              </li>
            ))}
          </ol>
          <div className="mt-10 grid gap-4 border-t border-line-dark pt-8 md:grid-cols-2">
            <p className="flex gap-3 leading-relaxed text-on-dark-soft">
              <GraduationCap className="mt-0.5 size-5 shrink-0 text-sun" aria-hidden />
              {L(
                "Formation des agents terrain, des gérants et des équipes d'ONG, sur le terrain et à distance.",
              )}
            </p>
            <p className="flex gap-3 leading-relaxed text-on-dark-soft">
              <LifeBuoy className="mt-0.5 size-5 shrink-0 text-sun" aria-hidden />
              {L(
                "Accompagnement pendant toute la campagne par l'agronome référent et l'équipe PEST AI.",
              )}
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
