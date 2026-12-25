import { useEffect, useState, type ReactNode } from "react";
import {
  BadgeCheck,
  Bell,
  Camera,
  Check,
  ChevronRight,
  CloudRain,
  FileText,
  Fingerprint,
  House,
  Inbox,
  LayoutDashboard,
  Map as MapIcon,
  MessageSquareText,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Sprout,
  Users,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Démo cliquable de l'accueil (lot Site 3c) : le visiteur touche les boutons en surbrillance et voit,
 * côte à côte, l'écran du terrain (téléphone) et celui de l'organisation (console).
 * Fonctions réelles du produit, mises en scène ; noms, lieux et valeurs fictifs.
 */

type Ctx = { go: () => void };
type Step = {
  /** Ce qui se passe, en une phrase (lu par les lecteurs d'écran). */
  caption: string;
  phone: (c: Ctx) => ReactNode;
  console: (c: Ctx) => ReactNode;
  /** Rubrique de la console mise en avant. */
  section: Section;
  /** Le bouton à toucher est dans la console (sur téléphone, on le signale sous l'écran). */
  consoleAction?: boolean;
};
type Scenario = { id: string; label: string; who: string; icon: LucideIcon; steps: Step[] };
type Section = "accueil" | "diagnostics" | "parcelles" | "programmes" | "meteo";

const SECTIONS: { id: Section; label: string; icon: LucideIcon }[] = [
  { id: "accueil", label: "Accueil", icon: LayoutDashboard },
  { id: "diagnostics", label: "Diagnostics", icon: Sparkles },
  { id: "parcelles", label: "Parcelles", icon: MapIcon },
  { id: "meteo", label: "Météo et alertes", icon: CloudRain },
  { id: "programmes", label: "Programmes", icon: FileText },
];

/* ------------------------------------------------------------------ */
/* Scénarios                                                           */
/* ------------------------------------------------------------------ */

const DIAGNOSTIC: Scenario = {
  id: "diagnostic",
  label: "Diagnostic photo",
  who: "Producteur et agronome",
  icon: Camera,
  steps: [
    {
      caption: "Aminata voit des taches sur son riz. Elle ouvre l'app producteur.",
      section: "diagnostics",
      phone: ({ go }) => (
        <ProducerHome>
          <Action onClick={go} className="w-full justify-between py-4">
            <span className="flex items-center gap-3">
              <Camera className="size-5" aria-hidden /> Photo d'une plante
            </span>
            <ChevronRight className="size-4" aria-hidden />
          </Action>
        </ProducerHome>
      ),
      console: () => <Queue items={[]} />,
    },
    {
      caption:
        "Elle photographie la feuille, même sans réseau : l'envoi partira dès qu'il revient.",
      section: "diagnostics",
      phone: ({ go }) => (
        <div className="flex h-full flex-col bg-forest-deep text-on-dark">
          <AppBar dark title="Photo de la plante" />
          <div className="relative mx-4 mt-6 flex-1 overflow-hidden rounded-2xl bg-forest">
            <Corners />
            <div className="absolute inset-x-3 top-1/2 -translate-y-1/2">
              <Leaf />
            </div>
            <p className="absolute inset-x-0 bottom-3 text-center text-xs text-on-dark-soft">
              Cadrez la partie malade
            </p>
          </div>
          <div className="grid place-items-center py-6">
            <Action onClick={go} round label="Prendre la photo">
              <Camera className="size-6" aria-hidden />
            </Action>
          </div>
        </div>
      ),
      console: () => <Queue items={[]} />,
    },
    {
      caption:
        "L'IA propose un diagnostic à partir de la zone et de la culture. Un agronome le vérifie avant toute réponse.",
      section: "diagnostics",
      phone: () => (
        <Screen title="Analyse de la photo">
          <div className="space-y-2">
            <Tick delay={0}>Zone : vallée du fleuve, Diamel</Tick>
            <Tick delay={350}>Culture : riz, tallage</Tick>
            <Tick delay={700}>Comparée aux maladies connues dans cette zone</Tick>
          </div>
          <div className="mt-4 rounded-2xl bg-paper p-4 ring-1 ring-border">
            <p className="text-xs font-semibold text-leaf">Proposition de l'IA</p>
            <p className="mt-1 font-display text-lg text-forest">Pyriculariose probable</p>
            <Meter label="Confiance" value={82} />
          </div>
          <p className="mt-3 flex items-center gap-2 rounded-xl bg-sun/15 px-3 py-2 text-xs text-forest">
            <BadgeCheck className="size-4 shrink-0 text-forest" aria-hidden />
            En attente de la validation d'un agronome
          </p>
        </Screen>
      ),
      consoleAction: true,
      console: ({ go }) => (
        <Queue
          items={[
            {
              who: "Aminata Ndiaye · riz",
              where: "Casier A4, Diamel",
              ai: "Pyriculariose · 82 %",
              active: true,
              actions: (
                <div className="mt-3 flex gap-2">
                  <Action onClick={go} small>
                    <Check className="size-3.5" aria-hidden /> Confirmer
                  </Action>
                  <span className="rounded-full px-3 py-1.5 text-xs text-ink-soft ring-1 ring-border">
                    Corriger
                  </span>
                </div>
              ),
            },
          ]}
        />
      ),
    },
    {
      caption:
        "Aminata reçoit la conduite à tenir dans l'app et par SMS. L'agronome peut prévenir les parcelles voisines.",
      section: "diagnostics",
      phone: ({ go }) => (
        <Screen title="Réponse de l'agronome">
          <div className="rounded-2xl bg-paper p-4 ring-1 ring-border">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-leaf">
              <BadgeCheck className="size-4" aria-hidden /> Diagnostic confirmé
            </p>
            <p className="mt-1 font-display text-lg text-forest">Pyriculariose du riz</p>
            <ul className="mt-3 space-y-2 text-[0.8rem] leading-snug text-ink-soft">
              <li>• Retirez et brûlez les feuilles les plus atteintes.</li>
              <li>• Suspendez les apports d'azote cette semaine.</li>
              <li>• Votre agent passe jeudi pour le traitement.</li>
            </ul>
          </div>
          <p className="mt-3 flex items-center gap-2 text-xs text-ink-soft">
            <MessageSquareText className="size-4 text-leaf" aria-hidden /> Reçu aussi par SMS
          </p>
          <Action onClick={go} className="mt-4 w-full justify-center">
            J'ai traité
          </Action>
        </Screen>
      ),
      console: () => (
        <Queue
          items={[
            {
              who: "Aminata Ndiaye · riz",
              where: "Casier A4, Diamel",
              ai: "Confirmé · réponse envoyée",
              done: true,
            },
          ]}
          footer={
            <Notice icon={Bell}>
              Alerte de zone possible : 14 parcelles de riz à moins de 3 km.
            </Notice>
          }
        />
      ),
    },
    {
      caption: "Le traitement est noté : la coopérative suit chaque cas jusqu'au bout.",
      section: "diagnostics",
      phone: () => <Done title="Traitement noté" text="Merci Aminata. Votre agent est prévenu." />,
      console: () => (
        <Queue
          items={[
            {
              who: "Aminata Ndiaye · riz",
              where: "Casier A4, Diamel",
              ai: "Traité · suivi clos",
              done: true,
            },
          ]}
        />
      ),
    },
  ],
};

const ENROL: Scenario = {
  id: "enrolement",
  label: "Enrôler une parcelle",
  who: "Agent de terrain",
  icon: Fingerprint,
  steps: [
    {
      caption: "Moussa, agent de la coopérative, enrôle une parcelle au champ.",
      section: "parcelles",
      phone: ({ go }) => (
        <div className="flex h-full flex-col bg-mist">
          <AppBar title="Bonjour Moussa" sub="Coopérative de Diamel" />
          <div className="grid grid-cols-2 gap-2 p-4">
            <Stat label="Producteurs" value="40" />
            <Stat label="Parcelles" value="40" />
          </div>
          <div className="mx-4 rounded-2xl bg-paper p-4 text-sm text-ink-soft ring-1 ring-border">
            Priorités du jour : 2 visites
          </div>
          <div className="mt-auto p-4">
            <div className="flex items-center justify-around rounded-full bg-forest-deep px-4 py-2.5 text-on-dark-soft">
              <House className="size-5" aria-hidden />
              <MapIcon className="size-5" aria-hidden />
              <Action onClick={go} round small label="Enrôler">
                <Plus className="size-5" aria-hidden />
              </Action>
              <Users className="size-5" aria-hidden />
              <Inbox className="size-5" aria-hidden />
            </div>
          </div>
        </div>
      ),
      console: () => <Registry count={40} />,
    },
    {
      caption: "Il choisit l'exploitante, ou l'enrôle si elle n'est pas encore enregistrée.",
      section: "parcelles",
      phone: ({ go }) => (
        <Screen title="Pour quel producteur ?">
          <div className="flex items-center gap-2 rounded-xl bg-paper px-3 py-2.5 text-sm text-ink-soft ring-1 ring-border">
            <Search className="size-4" aria-hidden /> Aminata
          </div>
          <Action onClick={go} className="mt-3 w-full justify-between">
            <span className="text-left">
              <span className="block">Aminata Ndiaye</span>
              <span className="block text-xs font-normal opacity-80">Membre n° 0142 · Diamel</span>
            </span>
            <ChevronRight className="size-4" aria-hidden />
          </Action>
          <p className="mt-3 rounded-xl border border-dashed border-border p-3 text-xs text-ink-soft">
            Nouveau producteur ? L'enrôler maintenant
          </p>
        </Screen>
      ),
      console: () => <Registry count={40} />,
    },
    {
      caption:
        "Il fait le tour de la parcelle : le contour est relevé au GPS, la surface calculée.",
      section: "parcelles",
      phone: ({ go }) => (
        <div className="flex h-full flex-col bg-mist">
          <AppBar title="Contour de la parcelle" />
          <div className="relative mx-4 mt-3 flex-1 overflow-hidden rounded-2xl bg-forest">
            <FieldMap />
          </div>
          <div className="grid grid-cols-2 gap-2 px-4 pt-3">
            <Stat label="Surface" value="1,12 ha" />
            <Stat label="Précision" value="± 3,5 m" />
          </div>
          <div className="p-4">
            <Action onClick={go} className="w-full justify-center">
              Terminer le contour
            </Action>
          </div>
        </div>
      ),
      console: () => <Registry count={40} />,
    },
    {
      caption:
        "La parcelle reçoit son AgroID, contrôlé à l'enregistrement. Elle apparaît dans le registre de la coopérative.",
      section: "parcelles",
      phone: () => (
        <Screen title="Parcelle enregistrée">
          <div className="rounded-2xl bg-forest-deep p-4 text-on-dark">
            <p className="text-xs text-on-dark-soft">AgroID</p>
            <p className="mt-1 font-mono text-lg tracking-wide text-sun">PAI-SN-7K4M9X2Q</p>
            <p className="mt-2 text-xs text-on-dark-soft">Casier A4 · Aminata Ndiaye · 1,12 ha</p>
          </div>
          <div className="mt-4 space-y-2">
            <Tick delay={0}>Surface plausible</Tick>
            <Tick delay={300}>Aucun chevauchement avec une autre parcelle</Tick>
            <Tick delay={600}>Précision du GPS suffisante</Tick>
          </div>
        </Screen>
      ),
      console: () => <Registry count={41} fresh />,
    },
  ],
};

const WEATHER: Scenario = {
  id: "meteo",
  label: "Alerte météo",
  who: "Agronome et producteurs",
  icon: CloudRain,
  steps: [
    {
      caption: "L'agronome voit de fortes pluies arriver jeudi sur la zone de Diamel.",
      section: "meteo",
      phone: () => <ProducerHome />,
      consoleAction: true,
      console: ({ go }) => (
        <Panel title="Prévisions · zone de Diamel">
          <RainBars />
          <div className="mt-4 flex items-center justify-between gap-3">
            <p className="text-xs text-ink-soft">Source : prévisions Open-Meteo</p>
            <Action onClick={go} small>
              <Bell className="size-3.5" aria-hidden /> Prévenir les producteurs
            </Action>
          </div>
        </Panel>
      ),
    },
    {
      caption:
        "Chaque producteur de la zone est prévenu, dans l'app ou par SMS s'il n'a pas de smartphone.",
      section: "meteo",
      phone: ({ go }) => (
        <Screen title="Alerte du jour">
          <div className="rounded-2xl bg-sun/20 p-4 ring-1 ring-sun/50">
            <p className="flex items-center gap-2 text-xs font-semibold text-forest">
              <CloudRain className="size-4" aria-hidden /> Fortes pluies jeudi
            </p>
            <p className="mt-2 text-sm leading-snug text-forest">
              Environ 30 mm attendus. Reportez l'épandage d'engrais à samedi.
            </p>
          </div>
          <div className="mt-4 max-w-[85%] rounded-2xl rounded-bl-sm bg-paper p-3 text-xs leading-snug text-ink-soft ring-1 ring-border">
            SMS · PEST AI : Fortes pluies jeudi (30 mm). Reportez l'engrais à samedi.
          </div>
          <Action onClick={go} className="mt-5 w-full justify-center">
            Compris
          </Action>
        </Screen>
      ),
      console: () => (
        <Panel title="Alerte envoyée">
          <RainBars />
          <div className="mt-4 grid grid-cols-3 gap-2">
            <Stat label="Producteurs prévenus" value="214" />
            <Stat label="Dans l'app" value="153" />
            <Stat label="Par SMS" value="61" />
          </div>
        </Panel>
      ),
    },
    {
      caption:
        "Les engrais ne sont pas lessivés par la pluie : un coût évité pour chaque producteur.",
      section: "meteo",
      phone: () => <Done title="Alerte lue" text="Rappel programmé samedi matin." />,
      console: () => (
        <Panel title="Alerte envoyée">
          <RainBars />
          <Notice icon={Check}>Lue par 172 producteurs sur 214.</Notice>
        </Panel>
      ),
    },
  ],
};

const REPORT: Scenario = {
  id: "rapport",
  label: "Rapport bailleur",
  who: "ONG et agents",
  icon: FileText,
  steps: [
    {
      caption:
        "L'agent enregistre sa visite : la pratique suivie par le programme est observée au champ.",
      section: "programmes",
      phone: ({ go }) => (
        <Screen title="Visite · Casier A4">
          <div className="space-y-2">
            <Choice checked>Repiquage en ligne appliqué</Choice>
            <Choice checked>Semences certifiées</Choice>
            <Choice>Désherbage en retard</Choice>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2" aria-hidden>
            {[0, 1, 2].map((i) => (
              <div key={i} className="aspect-square rounded-lg bg-leaf/25" />
            ))}
          </div>
          <Action onClick={go} className="mt-5 w-full justify-center">
            Envoyer la visite
          </Action>
        </Screen>
      ),
      console: () => <Indicator value={63} />,
    },
    {
      caption:
        "L'indicateur du programme se met à jour, sans ressaisie. Les petits effectifs restent masqués.",
      section: "programmes",
      phone: () => (
        <Done title="Visite envoyée" text="Elle compte dans les indicateurs du programme." />
      ),
      consoleAction: true,
      console: ({ go }) => (
        <Indicator
          value={64}
          fresh
          action={
            <Action onClick={go} small>
              <FileText className="size-3.5" aria-hidden /> Préparer le rapport T3
            </Action>
          }
        />
      ),
    },
    {
      caption: "Le rapport trimestriel est figé et exporté : chaque chiffre renvoie au terrain.",
      section: "programmes",
      phone: () => (
        <Done title="Visite envoyée" text="Elle compte dans les indicateurs du programme." />
      ),
      console: () => (
        <Panel title="Rapport T3 · programme riz durable">
          <div className="rounded-xl bg-mist p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-forest">
              <BadgeCheck className="size-4 text-leaf" aria-hidden /> Figé le 30 septembre
            </p>
            <ul className="mt-3 space-y-1.5 text-xs text-ink-soft">
              <li>12 indicateurs, dont 9 calculés depuis le terrain</li>
              <li>3 valeurs déclarées, validées avec justificatif</li>
              <li>Chiffres sur moins de 5 personnes : masqués</li>
            </ul>
          </div>
          <div className="mt-4 flex gap-2">
            <span className="rounded-full bg-forest px-3 py-1.5 text-xs font-semibold text-on-dark">
              Export PDF
            </span>
            <span className="rounded-full px-3 py-1.5 text-xs text-forest ring-1 ring-border">
              Export Excel
            </span>
          </div>
        </Panel>
      ),
    },
  ],
};

const SCENARIOS: Scenario[] = [DIAGNOSTIC, ENROL, WEATHER, REPORT];

/* ------------------------------------------------------------------ */
/* Composant                                                           */
/* ------------------------------------------------------------------ */

export function LiveDemo() {
  const [scenarioId, setScenarioId] = useState(DIAGNOSTIC.id);
  const [index, setIndex] = useState(0);
  const scenario = SCENARIOS.find((s) => s.id === scenarioId) ?? DIAGNOSTIC;
  const last = scenario.steps.length - 1;
  const step = scenario.steps[Math.min(index, last)] ?? DIAGNOSTIC.steps[0];
  if (!step) return null;
  const go = () => setIndex((i) => Math.min(i + 1, last));
  const choose = (id: string) => {
    setScenarioId(id);
    setIndex(0);
  };

  return (
    <div className="overflow-hidden rounded-[1.6rem] bg-forest-deep text-left lg:rounded-[2.2rem]">
      <div
        role="tablist"
        aria-label="Parcours de démonstration"
        className="grid grid-cols-2 gap-2 border-b border-line-dark p-3 sm:p-4 lg:grid-cols-4"
      >
        {SCENARIOS.map((s) => {
          const on = s.id === scenario.id;
          return (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => choose(s.id)}
              className={cn(
                "flex items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition focus-visible:ring-2 focus-visible:ring-sun focus-visible:outline-none sm:px-4",
                on
                  ? "bg-sun text-forest-deep"
                  : "text-on-dark-soft hover:bg-on-dark/10 hover:text-on-dark",
              )}
            >
              <s.icon className="size-5 shrink-0" aria-hidden />
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{s.label}</span>
                <span
                  className={cn(
                    "hidden text-xs sm:block",
                    on ? "text-forest/75" : "text-on-dark-soft/80",
                  )}
                >
                  {s.who}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-6 p-4 sm:p-6 lg:grid-cols-[19rem_1fr] lg:gap-8 lg:p-8">
        <div>
          <p className="mb-3 text-center text-xs font-semibold text-on-dark-soft">Sur le terrain</p>
          <div className="mx-auto w-full max-w-[18.5rem] rounded-[2.6rem] bg-forest p-2.5 ring-1 ring-line-dark">
            <div
              key={`${scenario.id}-${index}`}
              className="h-[30rem] animate-rise sm:h-[33rem] overflow-hidden rounded-[2.1rem] bg-mist text-forest"
            >
              {step.phone({ go })}
            </div>
          </div>
          {step.consoleAction ? (
            <p className="mt-3 text-center text-sm font-semibold text-sun lg:hidden">
              Continuez dans la console, juste en dessous.
            </p>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-col">
          <p className="mb-3 text-center text-xs font-semibold text-on-dark-soft lg:text-left">
            Dans la console de l'organisation
          </p>
          <div className="flex min-h-[15rem] flex-1 sm:min-h-[22rem] overflow-hidden rounded-[1.1rem] bg-paper text-forest ring-1 ring-line-dark">
            <nav
              aria-hidden
              className="hidden w-44 shrink-0 flex-col gap-1 bg-forest-deep p-3 md:flex"
            >
              <p className="mb-3 px-2 font-display text-sm text-on-dark">
                PEST AI <span className="text-sun">OS</span>
              </p>
              {SECTIONS.map((s) => (
                <span
                  key={s.id}
                  className={cn(
                    "flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs",
                    s.id === step.section
                      ? "bg-on-dark/10 font-semibold text-on-dark"
                      : "text-on-dark-soft",
                  )}
                >
                  <s.icon className="size-3.5" aria-hidden /> {s.label}
                </span>
              ))}
            </nav>
            <div
              key={`c-${scenario.id}-${index}`}
              className="min-w-0 flex-1 animate-rise p-4 sm:p-5"
            >
              {step.console({ go })}
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <p aria-live="polite" className="max-w-xl text-base leading-relaxed text-on-dark">
              {step.caption}
            </p>
            <div className="flex shrink-0 items-center gap-3">
              <span className="flex gap-1.5" aria-label={`Étape ${index + 1} sur ${last + 1}`}>
                {scenario.steps.map((_, i) => (
                  <span
                    key={i}
                    className={cn(
                      "h-1.5 rounded-full transition-all",
                      i === index ? "w-6 bg-sun" : "w-1.5 bg-on-dark/30",
                    )}
                  />
                ))}
              </span>
              <button
                type="button"
                onClick={() => setIndex(0)}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-on-dark-soft ring-1 ring-line-dark transition hover:text-on-dark focus-visible:ring-2 focus-visible:ring-sun focus-visible:outline-none"
              >
                <RotateCcw className="size-3.5" aria-hidden /> Recommencer
              </button>
            </div>
          </div>
          <p className="mt-3 text-xs text-on-dark-soft">
            {index < last ? "Touchez le bouton jaune pour avancer. " : ""}
            Démonstration : fonctions réelles de PEST AI, noms et valeurs fictifs.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Éléments d'écran                                                    */
/* ------------------------------------------------------------------ */

/** Le bouton à toucher pour avancer : jaune, avec un halo qui attire l'œil. */
function Action({
  onClick,
  children,
  className,
  small,
  round,
  label,
}: {
  onClick: () => void;
  children: ReactNode;
  className?: string;
  small?: boolean;
  round?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        "relative inline-flex animate-halo items-center gap-2 bg-sun font-semibold text-forest-deep transition motion-reduce:animate-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2 focus-visible:outline-none active:scale-[0.97]",
        round ? "grid place-items-center rounded-full" : "rounded-2xl",
        round
          ? small
            ? "size-11"
            : "size-16"
          : small
            ? "rounded-full px-3 py-1.5 text-xs"
            : "px-4 py-3 text-sm",
        className,
      )}
    >
      <span className="relative inline-flex items-center gap-2">{children}</span>
    </button>
  );
}

function AppBar({ title, sub, dark }: { title: string; sub?: string; dark?: boolean }) {
  return (
    <div className={cn("px-5 pt-6 pb-4", dark ? "" : "bg-forest-deep text-on-dark")}>
      <p className="font-display text-lg leading-tight">{title}</p>
      {sub ? <p className="mt-0.5 text-xs text-on-dark-soft">{sub}</p> : null}
    </div>
  );
}

function Screen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex h-full flex-col bg-mist">
      <AppBar title={title} />
      <div className="flex-1 overflow-hidden p-4">{children}</div>
    </div>
  );
}

function ProducerHome({ children }: { children?: ReactNode }) {
  return (
    <div className="flex h-full flex-col bg-mist">
      <AppBar title="Bonjour Aminata" sub="Casier A4 · riz · Diamel" />
      <div className="space-y-3 p-4">
        <div className="flex items-center justify-between rounded-2xl bg-paper p-4 ring-1 ring-border">
          <span>
            <span className="block text-xs text-ink-soft">Aujourd'hui</span>
            <span className="block font-display text-2xl text-forest">34°</span>
          </span>
          <Sprout className="size-8 text-leaf" aria-hidden />
        </div>
        {children ?? (
          <div className="rounded-2xl bg-paper p-4 text-sm text-ink-soft ring-1 ring-border">
            Aucune alerte pour le moment.
          </div>
        )}
        <div className="rounded-2xl bg-paper p-4 text-sm text-ink-soft ring-1 ring-border">
          Ma carte AgroID · 1 parcelle
        </div>
      </div>
    </div>
  );
}

function Done({ title, text }: { title: string; text: string }) {
  return (
    <div className="grid h-full place-items-center bg-mist p-6 text-center">
      <div>
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-leaf text-on-dark">
          <Check className="size-8" aria-hidden />
        </span>
        <p className="mt-5 font-display text-xl text-forest">{title}</p>
        <p className="mt-2 text-sm text-ink-soft">{text}</p>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-paper p-3 ring-1 ring-border">
      <p className="text-[0.7rem] text-ink-soft">{label}</p>
      <p className="mt-0.5 font-display text-lg text-forest">{value}</p>
    </div>
  );
}

function Tick({ children, delay }: { children: ReactNode; delay: number }) {
  return (
    <p
      className="flex animate-rise items-center gap-2 text-sm text-forest"
      style={{ animationDelay: `${delay}ms` }}
    >
      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-leaf text-on-dark">
        <Check className="size-3" aria-hidden />
      </span>
      {children}
    </p>
  );
}

function Choice({ children, checked }: { children: ReactNode; checked?: boolean }) {
  return (
    <p className="flex items-center gap-2 rounded-xl bg-paper px-3 py-2.5 text-sm text-forest ring-1 ring-border">
      <span
        className={cn(
          "grid size-5 place-items-center rounded-md",
          checked ? "bg-leaf text-on-dark" : "ring-1 ring-border",
        )}
      >
        {checked ? <Check className="size-3" aria-hidden /> : null}
      </span>
      {children}
    </p>
  );
}

function Meter({ label, value }: { label: string; value: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const t = window.setTimeout(() => setShown(value), 150);
    return () => window.clearTimeout(t);
  }, [value]);
  return (
    <div className="mt-3">
      <div className="flex justify-between text-xs text-ink-soft">
        <span>{label}</span>
        <span className="font-semibold text-forest">{value} %</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-mist">
        <div
          className="h-full rounded-full bg-leaf transition-[width] duration-1000"
          style={{ width: `${shown}%` }}
        />
      </div>
    </div>
  );
}

function Corners() {
  const c = "absolute size-6 border-sun";
  return (
    <span aria-hidden>
      <span className={cn(c, "top-3 left-3 border-t-2 border-l-2")} />
      <span className={cn(c, "top-3 right-3 border-t-2 border-r-2")} />
      <span className={cn(c, "bottom-8 left-3 border-b-2 border-l-2")} />
      <span className={cn(c, "right-3 bottom-8 border-r-2 border-b-2")} />
    </span>
  );
}

/** Feuille de riz avec des lésions (illustration). */
function Leaf() {
  return (
    <svg viewBox="0 0 320 90" className="block h-auto w-full" aria-hidden>
      <path d="M6 58 C 90 20, 230 18, 314 34 C 230 40, 100 52, 6 64 Z" className="fill-leaf" />
      <path
        d="M10 61 C 110 40, 230 30, 312 34"
        className="stroke-leaf-glow"
        strokeWidth="1.2"
        fill="none"
        opacity="0.6"
      />
      {[
        [92, 44],
        [150, 37],
        [205, 34],
        [250, 33],
      ].map(([x, y]) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(-8)`}>
          {/* Couleurs de la lésion (brun, centre gris) : propres à l'illustration. */}
          <path d="M-14 0 L0 -5 L14 0 L0 5 Z" fill="#8a5a2b" />
          <path d="M-6 0 L0 -2 L6 0 L0 2 Z" fill="#cfc6b4" />
        </g>
      ))}
    </svg>
  );
}

/** Carte du relevé GPS : le contour se dessine point par point. */
function FieldMap() {
  const pts = "40,60 210,48 232,220 52,236";
  return (
    <svg viewBox="0 0 270 280" className="absolute inset-0 h-full w-full" aria-hidden>
      <defs>
        <pattern id="demo-grid" width="22" height="22" patternUnits="userSpaceOnUse">
          <path d="M22 0H0V22" fill="none" stroke="currentColor" strokeOpacity="0.12" />
        </pattern>
      </defs>
      <rect width="270" height="280" fill="url(#demo-grid)" className="text-on-dark" />
      <polygon
        points={pts}
        className="fill-sun/20 stroke-sun"
        strokeWidth="3"
        strokeLinejoin="round"
        pathLength={100}
        strokeDasharray="100"
        style={{ animation: "demo-draw 2.4s ease-out forwards" }}
      />
      {pts.split(" ").map((p, i) => {
        const [x, y] = p.split(",");
        return (
          <circle
            key={p}
            cx={x}
            cy={y}
            r="6"
            className="fill-paper stroke-forest animate-rise"
            strokeWidth="2"
            style={{ animationDelay: `${i * 500}ms` }}
          />
        );
      })}
      <style>
        {
          "@keyframes demo-draw { from { stroke-dashoffset: 100; } to { stroke-dashoffset: 0; } } @media (prefers-reduced-motion: reduce) { polygon { animation: none !important; stroke-dasharray: none; } }"
        }
      </style>
    </svg>
  );
}

/* --- Console --- */

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="font-display text-lg text-forest">{title}</p>
      <div className="mt-4">{children}</div>
    </div>
  );
}

function Notice({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <p className="mt-4 flex animate-rise items-start gap-2 rounded-xl bg-leaf-soft px-3 py-2.5 text-xs leading-snug text-forest">
      <Icon className="mt-0.5 size-4 shrink-0 text-leaf" aria-hidden />
      {children}
    </p>
  );
}

type QueueItem = {
  who: string;
  where: string;
  ai: string;
  active?: boolean;
  done?: boolean;
  actions?: ReactNode;
};

function Queue({ items, footer }: { items: QueueItem[]; footer?: ReactNode }) {
  return (
    <Panel title="Photos à examiner">
      {items.length === 0 ? (
        <div className="grid h-40 place-items-center rounded-xl border border-dashed border-border text-sm text-ink-soft">
          Aucune photo en attente.
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map((it) => (
            <li
              key={it.who}
              className={cn(
                "rounded-xl p-3 ring-1",
                it.active ? "bg-sun/10 ring-sun/60" : "bg-paper ring-border",
              )}
            >
              <div className="flex items-center gap-3">
                <div className="w-20 shrink-0 overflow-hidden rounded-lg bg-forest p-1">
                  <Leaf />
                </div>
                <div className="min-w-0 text-sm">
                  <p className="truncate font-semibold text-forest">{it.who}</p>
                  <p className="truncate text-xs text-ink-soft">{it.where}</p>
                  <p
                    className={cn(
                      "mt-1 inline-flex items-center gap-1 text-xs font-semibold",
                      it.done ? "text-leaf" : "text-forest",
                    )}
                  >
                    {it.done ? (
                      <BadgeCheck className="size-3.5" aria-hidden />
                    ) : (
                      <Sparkles className="size-3.5" aria-hidden />
                    )}
                    {it.ai}
                  </p>
                </div>
              </div>
              {it.actions}
            </li>
          ))}
        </ul>
      )}
      {footer}
    </Panel>
  );
}

function Registry({ count, fresh }: { count: number; fresh?: boolean }) {
  const rows: [string, string, string][] = [
    ["PAI-SN-3F8H2L6R", "Ousmane Sow", "0,86 ha"],
    ["PAI-SN-9C2D7T1M", "Fatou Gaye", "1,40 ha"],
    ["PAI-SN-5B6N8K4P", "Ibrahima Diallo", "2,05 ha"],
  ];
  return (
    <Panel title="Registre des parcelles">
      <div className="mb-3 flex gap-2">
        <Stat label="Parcelles" value={String(count)} />
        <Stat label="Membres" value="40" />
      </div>
      <div className="overflow-hidden rounded-xl ring-1 ring-border">
        <table className="w-full text-left text-xs">
          <thead className="bg-mist text-ink-soft">
            <tr>
              <th className="px-3 py-2 font-semibold">AgroID</th>
              <th className="px-3 py-2 font-semibold">Exploitant</th>
              <th className="px-3 py-2 text-right font-semibold">Surface</th>
            </tr>
          </thead>
          <tbody>
            {fresh ? (
              <tr className="animate-rise bg-sun/15">
                <td className="px-3 py-2 font-mono text-forest">PAI-SN-7K4M9X2Q</td>
                <td className="px-3 py-2 text-forest">Aminata Ndiaye</td>
                <td className="px-3 py-2 text-right text-forest">1,12 ha</td>
              </tr>
            ) : null}
            {rows.map(([id, who, area]) => (
              <tr key={id} className="border-t border-border">
                <td className="px-3 py-2 font-mono text-ink-soft">{id}</td>
                <td className="px-3 py-2 text-forest">{who}</td>
                <td className="px-3 py-2 text-right text-ink-soft">{area}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function RainBars() {
  const days: [string, number][] = [
    ["Lun", 0],
    ["Mar", 2],
    ["Mer", 6],
    ["Jeu", 31],
    ["Ven", 9],
  ];
  const max = 31;
  return (
    <div>
      <div className="flex h-36 items-end gap-3 border-b border-border pb-1">
        {days.map(([d, mm]) => (
          <div key={d} className="flex flex-1 flex-col items-center justify-end gap-1">
            <span className="text-[0.7rem] font-semibold text-forest">{mm} mm</span>
            <span
              className={cn(
                "w-full max-w-10 rounded-t-[4px]",
                mm === max ? "bg-sun" : "bg-leaf/60",
              )}
              style={{ height: `${Math.max(4, (mm / max) * 100)}px` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-3">
        {days.map(([d]) => (
          <span key={d} className="flex-1 text-center text-[0.7rem] text-ink-soft">
            {d}
          </span>
        ))}
      </div>
    </div>
  );
}

function Indicator({
  value,
  fresh,
  action,
}: {
  value: number;
  fresh?: boolean;
  action?: ReactNode;
}) {
  return (
    <Panel title="Programme riz durable · 3 coopératives">
      <div className="rounded-xl bg-mist p-4">
        <p className="text-xs text-ink-soft">Producteurs appliquant le repiquage en ligne</p>
        <p className="mt-1 flex items-baseline gap-2">
          <span className="font-display text-4xl text-forest">{value} %</span>
          <span className="text-xs text-ink-soft">cible 70 %</span>
          {fresh ? (
            <span className="animate-rise rounded-full bg-leaf-soft px-2 py-0.5 text-xs font-semibold text-leaf">
              +1 visite validée
            </span>
          ) : null}
        </p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-paper">
          <div
            className="h-full rounded-full bg-leaf transition-[width] duration-700"
            style={{ width: `${(value / 70) * 100}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-ink-soft">
          Calculé depuis les visites des agents · en bonne voie
        </p>
      </div>
      {action ? <div className="mt-4">{action}</div> : null}
    </Panel>
  );
}
