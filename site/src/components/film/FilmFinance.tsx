import {
  AlertTriangle,
  Check,
  CloudRain,
  Download,
  FileText,
  Gauge,
  Map as MapIcon,
  Target,
  Inbox,
  Send,
  Umbrella,
  Workflow,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { FinCarte, FinObjectifs, FinVerification } from "./FilmSatScreens";
import {
  Band,
  Bar,
  Card,
  Columns,
  Donut,
  Kpi,
  Legend,
  Lines,
  PdfCover,
  PdfEyebrow,
  PdfPage,
  PdfRows,
  Pill,
  Shell,
  Toast,
  Toggle,
  type NavItem,
} from "./filmKit";

/**
 * L'espace Financement (SFA) du Web OS tel que le joue le film de la page Financeurs :
 * portefeuille agricole, demandes de crédit, dossier avec le score SFA expliqué, échéancier calé
 * sur la récolte, sinistre et assurance indicielle, automatisations. Données fictives.
 * Le SFA éclaire la décision ; l'octroi reste celle de l'institution.
 */

export type FinScreen =
  | "carte"
  | "objectifs"
  | "portefeuille"
  | "demandes"
  | "dossier"
  | "verification"
  | "echeancier"
  | "sinistre"
  | "automatisations";

export type FinState = {
  screen: FinScreen;
  /** Demandes : carte sélectionnée. Dossier et sinistre : étape. Automatisations : règles actives. */
  selected?: boolean;
  step?: number;
  rules?: number;
  toast?: boolean;
  /** Sinistre : passage satellite affiché sur la carte, avant l'ouverture du dossier. */
  pass?: number;
  /** Carte du portefeuille : filtre, crédit ouvert, report proposé. Objectifs : scénario. */
  crops?: ("riz" | "tomate" | "oignon")[] | null;
  open?: boolean;
  done?: boolean;
  scenario?: boolean;
};

// Menu court, comme le film de l'accueil : chaque entrée regroupe plusieurs écrans.
const NAV: NavItem[] = [
  { id: "carte", label: "Portefeuille", icon: MapIcon },
  { id: "objectifs", label: "Prévisions", icon: Target },
  { id: "demandes", label: "Demandes", icon: Inbox },
  { id: "dossier", label: "Dossiers", icon: Gauge },
  { id: "sinistre", label: "Sinistres", icon: Umbrella },
  { id: "automatisations", label: "Automatisations", icon: Workflow },
];

const ACTIVE: Record<FinScreen, string> = {
  carte: "carte",
  portefeuille: "carte",
  objectifs: "objectifs",
  echeancier: "objectifs",
  demandes: "demandes",
  dossier: "dossier",
  verification: "dossier",
  sinistre: "sinistre",
  automatisations: "automatisations",
};

const ORG = "IMF Sahel Crédit";
const GREEN = "#3a9442";
const FOREST = "#184429";
const GOLD = "#e8aa17";
const TOMATO = "#d64545";
const ONION = "#8b5cf6";

export function FilmFinance(s: FinState) {
  return (
    <Shell
      space="Espace financement"
      org={ORG}
      nav={NAV}
      active={ACTIVE[s.screen]}
      search="Rechercher un producteur, un dossier, une coopérative…"
      user="Mariama Fall"
      initials="MF"
      bell={Boolean(s.toast)}
    >
      {s.screen === "carte" && (
        <FinCarte crops={s.crops ?? null} open={Boolean(s.open)} done={Boolean(s.done)} />
      )}
      {s.screen === "objectifs" && <FinObjectifs scenario={Boolean(s.scenario)} />}
      {s.screen === "portefeuille" && <Portefeuille />}
      {s.screen === "demandes" && <Demandes selected={Boolean(s.selected)} />}
      {s.screen === "dossier" && <Dossier step={s.step ?? 0} />}
      {s.screen === "echeancier" && <Echeancier />}
      {s.screen === "verification" && <FinVerification step={s.step ?? 0} />}
      {s.screen === "sinistre" && <Sinistre step={s.step ?? 0} />}
      {s.screen === "automatisations" && <Automatisations rules={s.rules ?? 0} />}
    </Shell>
  );
}

/* ---------- 1. Portefeuille agricole ---------- */

function Portefeuille() {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <Band
        over={`${ORG} · portefeuille agricole`}
        title="Vos crédits agricoles, vus depuis le terrain"
        sub="4 coopératives partenaires · campagne de contre-saison 2026 · données partagées avec accord"
      />
      <div className="-mt-9 space-y-3 px-6">
        <div className="grid grid-cols-4 gap-3">
          <Kpi label="Encours agricole" value="412 M" sub="FCFA · 1 380 producteurs" />
          <Kpi label="Retards de plus de 30 jours" value="3,1 %" sub="−1,4 point sur un an" />
          <Kpi label="Score SFA médian" value="71 / 100" sub="niveau B · fiable" />
          <Kpi label="Récoltes déjà pesées" value="38 %" sub="avant les échéances" />
        </div>
        <div className="grid grid-cols-[1fr_1.3fr_1fr] gap-3">
          <Card className="space-y-2 py-3">
            <p className="text-[13px] font-bold">Encours par culture</p>
            <div className="flex items-center gap-3">
              <Donut
                parts={[
                  { label: "Riz", value: 238, color: GREEN },
                  { label: "Oignon", value: 104, color: ONION },
                  { label: "Tomate", value: 70, color: TOMATO },
                ]}
                center="412 M"
                sub="FCFA"
              />
              <Legend
                parts={[
                  { label: "Riz", value: 238, color: GREEN },
                  { label: "Oignon", value: 104, color: ONION },
                  { label: "Tomate", value: 70, color: TOMATO },
                ]}
                unit=" M"
              />
            </div>
          </Card>
          <Card className="space-y-2 py-3">
            <p className="text-[13px] font-bold">Remboursements attendus et récoltes prévues</p>
            <Columns
              labels={["Jan.", "Fév.", "Mars", "Avr.", "Mai", "Juin"]}
              series={[
                { name: "Échéances (M FCFA)", color: FOREST, values: [18, 24, 61, 96, 112, 38] },
                {
                  name: "Récoltes prévues (×10 t)",
                  color: GOLD,
                  values: [12, 20, 58, 104, 118, 30],
                },
              ]}
              height={104}
            />
          </Card>
          <Card className="space-y-2 py-3">
            <p className="flex justify-between text-[13px] font-bold">
              À surveiller <span className="text-os-muted">3</span>
            </p>
            {[
              ["warn", "Pluies déficitaires à Podor", "212 dossiers exposés · 58 M FCFA"],
              ["danger", "Score en baisse : GIE Démette", "−9 points · 2 visites manquées"],
              ["muted", "14 échéances dans 7 jours", "récoltes déjà pesées pour 11"],
            ].map(([tone, t, sub]) => (
              <div key={t} className="flex items-center gap-2.5 rounded-xl bg-os-surface px-3 py-2">
                <AlertTriangle
                  className={cn(
                    "size-4 shrink-0",
                    tone === "warn"
                      ? "text-os-gold-deep"
                      : tone === "danger"
                        ? "text-os-danger"
                        : "text-os-muted",
                  )}
                />
                <span>
                  <span className="block text-[11.5px] font-bold">{t}</span>
                  <span className="block text-[10px] text-os-muted">{sub}</span>
                </span>
              </div>
            ))}
          </Card>
        </div>
        <Card className="p-0">
          <div className="grid grid-cols-[1.5fr_0.8fr_0.9fr_0.8fr_1.1fr] gap-2 border-b border-os-line px-4 py-2 text-[10.5px] font-bold text-os-muted">
            <span>Coopérative</span>
            <span>Dossiers</span>
            <span>Encours</span>
            <span>SFA médian</span>
            <span className="text-right">Retards &gt; 30 j</span>
          </div>
          {[
            ["CR Diamel", "486", "142 M", "76", 1.8],
            ["Union Dodel", "402", "121 M", "72", 2.6],
            ["Coop. Guédé", "281", "88 M", "69", 3.9],
            ["GIE Démette", "211", "61 M", "61", 6.2],
          ].map(([n, d, e, sfa, par]) => (
            <div
              key={n as string}
              className="grid grid-cols-[1.5fr_0.8fr_0.9fr_0.8fr_1.1fr] items-center gap-2 border-b border-os-line/60 px-4 py-1.5 text-[11.5px] last:border-0"
            >
              <b>{n}</b>
              <span>{d}</span>
              <span>{e}</span>
              <span>{sfa}</span>
              <span className="flex items-center justify-end gap-2">
                <span className="w-16">
                  <Bar pct={(par as number) * 10} color={(par as number) > 5 ? TOMATO : GREEN} />
                </span>
                <b>{String(par).replace(".", ",")} %</b>
              </span>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}

/* ---------- 2. Demandes de crédit ---------- */

const COLUMNS: [string, [string, string, string, string][]][] = [
  [
    "Reçues",
    [
      ["Aminata Tall", "CR Diamel · riz", "450 000", "B"],
      ["Samba Diallo", "Union Dodel · oignon", "620 000", "C"],
    ],
  ],
  [
    "En analyse",
    [
      ["Fatou Niang", "Coop. Guédé · tomate", "380 000", "A"],
      ["Ibrahima Sy", "CR Diamel · riz", "510 000", "B"],
    ],
  ],
  ["Comité", [["Mame Diarra Ba", "Union Dodel · riz", "700 000", "B"]]],
  [
    "Décaissées",
    [
      ["Moussa Ba", "CR Diamel · riz", "540 000", "A"],
      ["Awa Thiam", "GIE Démette · tomate", "300 000", "B"],
    ],
  ],
];

const LEVEL: Record<string, "ok" | "info" | "warn"> = { A: "ok", B: "info", C: "warn" };

function Demandes({ selected }: { selected: boolean }) {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <Band
        over="Demandes de crédit"
        title="De la demande au décaissement"
        sub="Chaque demande arrive avec la parcelle, l'historique des campagnes et le score SFA"
      />
      <div className="-mt-9 grid grid-cols-4 gap-3 px-6">
        {COLUMNS.map(([title, cards]) => (
          <div key={title} className="space-y-2 rounded-[16px] bg-white/70 p-2.5 shadow-sm">
            <p className="flex items-center justify-between px-1 text-[12px] font-bold">
              {title} <span className="text-os-muted">{cards.length}</span>
            </p>
            {cards.map(([n, c, amount, lvl]) => (
              <div
                key={n}
                data-demo={n === "Fatou Niang" ? "demande-niang" : undefined}
                className={cn(
                  "space-y-1.5 rounded-xl bg-white p-2.5 shadow-sm ring-1 ring-os-line transition",
                  n === "Fatou Niang" && selected && "ring-2 ring-os-gold",
                )}
              >
                <p className="flex items-center justify-between text-[11.5px]">
                  <b>{n}</b>
                  <Pill tone={LEVEL[lvl] ?? "muted"}>SFA {lvl}</Pill>
                </p>
                <p className="text-[10px] text-os-muted">{c}</p>
                <p className="text-[11px] font-bold">{amount} FCFA</p>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- 3. Dossier de crédit et score SFA ---------- */

function Dossier({ step }: { step: number }) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#e6ece6]">
      <div className="flex items-center gap-3 bg-white px-5 py-2.5 shadow-sm">
        <span>
          <span className="block text-[10px] text-os-muted">Dossiers › Coop. Guédé</span>
          <b className="text-[15px]">Fatou Niang · crédit de campagne tomate</b>
        </span>
        <span className="ml-auto flex gap-2">
          <span
            data-demo="exporter-dossier"
            className="flex items-center gap-1 rounded-full border border-os-forest px-3 py-1.5 text-[11px] font-bold text-os-forest"
          >
            <Download className="size-3.5" /> Exporter en PDF
          </span>
          <span
            data-demo="envoyer-comite"
            className={cn(
              "flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold",
              step >= 2 ? "bg-os-surface text-os-forest" : "bg-os-forest text-white",
            )}
          >
            {step >= 2 ? <Check className="size-3.5" /> : <Send className="size-3.5" />}
            {step >= 2 ? "Transmis au comité" : "Transmettre au comité"}
          </span>
        </span>
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-5 p-5">
        <div className="space-y-3">
          <Card className="flex items-center gap-4 py-3">
            <span className="relative grid size-[92px] shrink-0 place-items-center">
              <svg viewBox="0 0 92 92" className="-rotate-90" aria-hidden>
                <circle cx="46" cy="46" r="38" fill="none" stroke="#e8efe8" strokeWidth="11" />
                <circle
                  cx="46"
                  cy="46"
                  r="38"
                  fill="none"
                  stroke={GREEN}
                  strokeWidth="11"
                  strokeDasharray={`${0.82 * 2 * Math.PI * 38} ${2 * Math.PI * 38}`}
                />
              </svg>
              <span className="absolute text-center leading-tight">
                <b className="block text-[22px]">82</b>
                <span className="text-[9px] text-os-muted">sur 100</span>
              </span>
            </span>
            <span>
              <Pill tone="ok">Niveau A · très fiable</Pill>
              <p className="mt-1.5 text-[11px] text-os-muted">
                Score SFA calculé le 24/12/2026 · modèle v1.3 · 4 campagnes suivies
              </p>
            </span>
          </Card>
          <Card className="space-y-1.5 py-3">
            <p className="text-[12px] font-bold">Pourquoi ce score</p>
            {[
              ["+", "Parcelle AgroID mesurée au GPS (1,2 ha) et contrôlée", 18],
              ["+", "4 campagnes suivies, rendements pesés au-dessus de la zone", 22],
              ["+", "Itinéraire technique respecté à 92 %", 14],
              ["+", "Crédit précédent remboursé à l'échéance", 20],
              ["−", "1 diagnostic de mildiou en 2025, traité à temps", -4],
            ].map(([sign, t, pts]) => (
              <p key={t as string} className="flex items-center gap-2 text-[10.5px]">
                <span
                  className={cn(
                    "grid size-4 shrink-0 place-items-center rounded-full text-[10px] font-bold text-white",
                    sign === "+" ? "bg-os-leaf" : "bg-os-danger",
                  )}
                >
                  {sign}
                </span>
                <span className="flex-1">{t}</span>
                <b className={(pts as number) < 0 ? "text-os-danger" : "text-os-forest"}>
                  {(pts as number) > 0 ? "+" : ""}
                  {pts}
                </b>
              </p>
            ))}
            <p className="mt-1 rounded-xl bg-os-surface px-3 py-2 text-[10px] text-os-muted">
              Le SFA informe. L'octroi du crédit reste la décision de l'institution, selon ses
              propres règles.
            </p>
          </Card>
        </div>
        <PdfPage footer={`Dossier de crédit · Fatou Niang · ${ORG}`}>
          <PdfCover
            over="Dossier de crédit"
            title="Fatou Niang"
            sub="Coop. Guédé · tomate industrielle · 380 000 FCFA"
            note="Partagé avec l'accord de la productrice, le 22/12/2026"
          />
          <div className="space-y-2 px-[20px] pt-[12px]">
            <PdfEyebrow>Exploitation</PdfEyebrow>
            <PdfRows
              rows={[
                ["Parcelle", "PAI-SN-6HD3 · 1,2 ha mesurés"],
                ["Campagnes suivies", "4 (2024 – 2026)"],
                ["Rendement moyen", "28,4 t/ha (zone : 24,1)"],
                ["Dernière récolte", "33,1 t, pesée à l'usine"],
              ]}
            />
            <PdfEyebrow>Score SFA</PdfEyebrow>
            <PdfRows
              rows={[
                ["Score", "82 / 100 · niveau A"],
                ["Calcul", "24/12/2026 · modèle v1.3"],
                ["Facteurs", "5, détaillés en page 2"],
              ]}
            />
            <PdfEyebrow>Demande</PdfEyebrow>
            <PdfRows
              rows={[
                ["Objet", "Intrants de la campagne de contre-saison"],
                ["Échéance proposée", "Après la récolte prévue, mi-avril 2027"],
              ]}
            />
          </div>
        </PdfPage>
      </div>
      {step >= 1 && step < 2 && (
        <Toast icon={FileText}>Dossier-credit-F-Niang.pdf téléchargé</Toast>
      )}
      {step >= 2 && <Toast icon={Send}>Dossier transmis au comité de crédit du 28/12</Toast>}
    </div>
  );
}

/* ---------- 4. Échéancier calé sur la récolte ---------- */

function Echeancier() {
  const rows: [string, string, string, string, "ok" | "warn" | "muted", string][] = [
    ["Moussa Ba", "Riz · 540 000", "Récolte pesée le 21/11", "Échéance 30/11", "ok", "Remboursé"],
    [
      "Fatou Niang",
      "Tomate · 380 000",
      "Récolte prévue mi-avril",
      "Échéance 30/04",
      "muted",
      "À venir",
    ],
    [
      "Samba Diallo",
      "Oignon · 620 000",
      "Récolte en retard de 12 j",
      "Échéance 15/03",
      "warn",
      "Report proposé",
    ],
    [
      "Awa Thiam",
      "Tomate · 300 000",
      "Récolte prévue fin mars",
      "Échéance 10/04",
      "muted",
      "À venir",
    ],
  ];
  return (
    <div className="absolute inset-0 overflow-hidden">
      <Band
        over="Échéanciers"
        title="Des échéances calées sur la récolte réelle"
        sub="Date de récolte tirée de l'itinéraire technique, puis confirmée par la pesée"
      />
      <div className="-mt-9 space-y-3 px-6">
        <Card className="py-3">
          <p className="mb-2 text-[12px] font-bold">
            Campagne de contre-saison : récoltes et échéances
          </p>
          <div className="relative h-[86px]">
            <div className="absolute inset-x-0 top-[38px] h-[2px] bg-os-line" />
            {["Janv.", "Févr.", "Mars", "Avril", "Mai", "Juin"].map((m, i) => (
              <span
                key={m}
                className="absolute top-[46px] -translate-x-1/2 text-[9.5px] text-os-muted"
                style={{ left: `${8 + i * 17}%` }}
              >
                {m}
              </span>
            ))}
            {[
              [44, "Récoltes d'oignon", GOLD],
              [58, "Récoltes de tomate", TOMATO],
              [66, "Échéances", FOREST],
            ].map(([x, l, c]) => (
              <span
                key={l as string}
                className="absolute top-[14px] -translate-x-1/2 text-center"
                style={{ left: `${x}%` }}
              >
                <span className="block text-[9.5px] font-bold whitespace-nowrap">{l}</span>
                <span
                  className="mx-auto mt-1 block size-3 rounded-full ring-2 ring-white"
                  style={{ background: c as string }}
                />
              </span>
            ))}
          </div>
        </Card>
        <Card className="p-0">
          {rows.map(([n, credit, harvest, due, tone, st]) => (
            <div
              key={n}
              className="grid grid-cols-[1.1fr_1fr_1.3fr_0.9fr_0.9fr] items-center gap-2 border-b border-os-line/60 px-4 py-2 text-[11.5px] last:border-0"
            >
              <b>{n}</b>
              <span className="text-os-muted">{credit}</span>
              <span>{harvest}</span>
              <span>{due}</span>
              <span className="text-right">
                <Pill tone={tone}>{st}</Pill>
              </span>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}

/* ---------- 5. Sinistre et assurance indicielle ---------- */

function Sinistre({ step }: { step: number }) {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <Band
        over="Sinistres · assurance récolte"
        title="Pluies déficitaires à Podor : le dossier se monte tout seul"
        sub="Indice de pluie de la zone, déclarations des producteurs, visites de constat des agents"
        roadmap
      />
      <div className="-mt-9 grid grid-cols-[1.25fr_1fr] gap-3 px-6">
        <Card className="space-y-2 py-3">
          <p className="text-[13px] font-bold">Pluie cumulée (mm) · commune de Podor</p>
          <Lines
            labels={["Juil.", "Août", "Sept.", "Oct."]}
            series={[
              { name: "Normale", color: GREEN, values: [40, 140, 230, 252] },
              { name: "2026", color: TOMATO, values: [22, 71, 118, 131] },
              {
                name: "Seuil de déclenchement",
                color: GOLD,
                values: [24, 84, 138, 151],
                dashed: true,
              },
            ]}
            height={140}
          />
          {step >= 1 ? (
            <p className="flex animate-rise items-center gap-2 rounded-xl bg-os-danger-bg px-3 py-2 text-[10.5px] font-bold text-os-danger">
              <CloudRain className="size-4" /> Seuil franchi le 18/09 : 212 contrats concernés
            </p>
          ) : (
            <p className="rounded-xl bg-os-surface px-3 py-2 text-[10.5px] text-os-muted">
              Données pluviométriques par satellite, mises à jour chaque jour.
            </p>
          )}
        </Card>
        <Card className="space-y-2 py-3">
          <p className="text-[13px] font-bold">Dossier de sinistre SIN-2026-031</p>
          {[
            ["Indice de pluie", "−48 % par rapport à la normale", step >= 1],
            ["Déclarations", "87 producteurs, avec photos", step >= 1],
            ["Visites de constat", "31 parcelles visitées par les agents", step >= 2],
            ["Pertes estimées", "41 % du rendement attendu", step >= 2],
          ].map(([k, v, ok]) => (
            <p
              key={k as string}
              className="flex items-center gap-2 rounded-xl bg-os-surface px-3 py-2 text-[11px]"
            >
              <span
                className={cn(
                  "grid size-4 shrink-0 place-items-center rounded-full",
                  ok ? "bg-os-leaf text-white" : "bg-os-subtle",
                )}
              >
                {ok ? <Check className="size-2.5" /> : null}
              </span>
              <b className="w-28 shrink-0">{k}</b>
              <span className="text-os-muted">{v}</span>
            </p>
          ))}
          <span
            data-demo="transmettre-assureur"
            className={cn(
              "flex items-center justify-center gap-2 rounded-full py-2 text-[12px] font-bold",
              step >= 3 ? "bg-os-surface text-os-forest" : "bg-os-forest text-white",
            )}
          >
            {step >= 3 ? <Check className="size-4" /> : <Send className="size-4" />}
            {step >= 3 ? "Transmis à l'assureur" : "Transmettre à l'assureur"}
          </span>
        </Card>
      </div>
      {step >= 3 && (
        <Toast icon={Umbrella}>Dossier SIN-2026-031 transmis, avec 87 déclarations</Toast>
      )}
    </div>
  );
}

/* ---------- 6. Automatisations ---------- */

const RULES: [string, string, string][] = [
  ["Quand une récolte est pesée", "Rappeler l'échéance au producteur par SMS", "Recouvrement"],
  [
    "Quand la pluie passe sous 60 % de la normale",
    "Ouvrir une pré-alerte sinistre sur la zone",
    "Assurance",
  ],
  ["Quand un score SFA baisse de 10 points", "Prévenir le chargé de crédit", "Risque"],
  [
    "Après l'accord du comité",
    "Décaisser par mobile money et notifier la coopérative",
    "Décaissement",
  ],
  ["Le 1er de chaque mois", "Envoyer le reporting du portefeuille (Excel)", "Reporting"],
];

function Automatisations({ rules }: { rules: number }) {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <Band
        over="Automatisations"
        title="Moins de relances à la main, plus de temps pour vos clients"
        sub="Des règles déclenchées par ce qui se passe au champ : pesée, pluie, score, comité"
        roadmap
      />
      <div className="-mt-9 grid grid-cols-[1.35fr_1fr] gap-3 px-6">
        <Card className="space-y-2 py-3">
          <p className="text-[13px] font-bold">Règles</p>
          {RULES.map(([when, then, tag], i) => (
            <div
              key={when}
              data-demo={`regle-${i}`}
              className="flex items-center gap-3 rounded-xl bg-os-surface px-3 py-2"
            >
              <Zap
                className={cn("size-4 shrink-0", i < rules ? "text-os-gold-deep" : "text-os-muted")}
              />
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-bold">{when}</span>
                <span className="block text-[10px] text-os-muted">→ {then}</span>
              </span>
              <Pill tone="muted">{tag}</Pill>
              <Toggle on={i < rules} />
            </div>
          ))}
        </Card>
        <Card className="space-y-2 py-3">
          <p className="text-[13px] font-bold">Journal d'aujourd'hui</p>
          {[
            ["09:10", "11 rappels d'échéance envoyés", "récoltes pesées cette semaine"],
            ["08:30", "Pré-alerte sinistre ouverte", "commune de Podor · 212 contrats"],
            ["08:05", "Alerte au chargé de crédit", "GIE Démette · score en baisse"],
            ["07:40", "Reporting du portefeuille envoyé", "direction des risques"],
          ]
            .slice(0, Math.max(1, rules))
            .map(([h, t, sub]) => (
              <p key={h} className="flex animate-rise gap-2.5 text-[11px]">
                <span className="w-9 shrink-0 font-mono text-[10px] text-os-muted">{h}</span>
                <span>
                  <b className="block">{t}</b>
                  <span className="text-[10px] text-os-muted">{sub}</span>
                </span>
              </p>
            ))}
          <p className="rounded-xl bg-os-gold-soft px-3 py-2 text-[10px] text-[#8a5a00]">
            Aucune décision de crédit n'est automatique : vous gardez la main.
          </p>
        </Card>
      </div>
    </div>
  );
}
