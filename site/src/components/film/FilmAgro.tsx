import {
  AlertTriangle,
  Banknote,
  Check,
  ClipboardCheck,
  Download,
  Factory,
  FileText,
  Fingerprint,
  LayoutGrid,
  LineChart,
  QrCode,
  Satellite,
  Scale,
  ScrollText,
  Send,
  Workflow,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Band,
  Bar,
  Card,
  Donut,
  Kpi,
  Legend,
  Lines,
  PdfCover,
  PdfEyebrow,
  PdfPage,
  PdfRows,
  Pill,
  Roadmap,
  Shell,
  Steps,
  Toast,
  Toggle,
  type NavItem,
} from "./filmKit";

/**
 * L'espace Agro-industrie du Web OS tel que le joue le film de la page Agro-industriels :
 * bassin d'approvisionnement, prévision des volumes, contrats producteurs, réception et pesée,
 * traçabilité d'un lot, automatisations et paiements des producteurs. Données fictives.
 * Les écrans marqués « Feuille de route » montrent des fonctions en préparation.
 */

export type AgroScreen =
  "accueil" | "prevision" | "contrats" | "collecte" | "lot" | "automatisations" | "paiements";

export type AgroState = {
  screen: AgroScreen;
  /** Prévision : ajustement par le satellite. Contrats : fiche ouverte. */
  satellite?: boolean;
  contrat?: boolean;
  /** Étape de l'écran (pesée, lot, paiements) ; règles actives (automatisations). */
  step?: number;
  rules?: number;
  toast?: boolean;
};

const NAV: NavItem[] = [
  { id: "accueil", label: "Bassin", icon: LayoutGrid },
  { id: "prevision", label: "Prévision des volumes", icon: LineChart },
  { id: "contrats", label: "Contrats producteurs", icon: ScrollText },
  { id: "collecte", label: "Réception et pesée", icon: Scale },
  { id: "lot", label: "Traçabilité", icon: Fingerprint },
  { id: "automatisations", label: "Automatisations", icon: Workflow },
  { id: "paiements", label: "Paiements", icon: Banknote },
];

const ORG = "Delta Agro-Industries";
const SEASON = "Hivernage 2026";
const GREEN = "#3a9442";
const FOREST = "#184429";
const GOLD = "#e8aa17";
const TOMATO = "#d64545";

export function FilmAgro(s: AgroState) {
  return (
    <Shell
      space="Espace agro-industrie"
      org={ORG}
      nav={NAV}
      active={s.screen}
      search="Rechercher un producteur, un contrat, un lot…"
      user="Ibou Sarr"
      initials="IS"
      bell={Boolean(s.toast)}
    >
      {s.screen === "accueil" && <Accueil />}
      {s.screen === "prevision" && <Prevision satellite={Boolean(s.satellite)} />}
      {s.screen === "contrats" && <Contrats open={Boolean(s.contrat)} />}
      {s.screen === "collecte" && <Collecte step={s.step ?? 0} />}
      {s.screen === "lot" && <Lot step={s.step ?? 0} />}
      {s.screen === "automatisations" && <Automatisations rules={s.rules ?? 0} />}
      {s.screen === "paiements" && <Paiements step={s.step ?? 0} />}
    </Shell>
  );
}

/* ---------- 1. Bassin d'approvisionnement ---------- */

const COOPS: [string, string, "riz" | "tomate", number, number, number, number, "ok" | "late"][] = [
  ["CR Diamel", "Ndiayène Pendao", "riz", 312, 468, 2_480, 1_120, "ok"],
  ["Union Dodel", "Dodel", "riz", 286, 421, 2_150, 720, "late"],
  ["GIE Ndiawdoune", "Ndiawdoune", "riz", 241, 352, 1_760, 610, "late"],
  ["Coop. Guédé", "Guédé Village", "tomate", 198, 284, 1_640, 410, "ok"],
  ["GIE Démette", "Démette", "tomate", 203, 335, 1_390, 320, "ok"],
];

function Accueil() {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <Band
        over={`${ORG} · campagne ${SEASON}`}
        title="Bassin d'approvisionnement"
        sub="5 coopératives sous contrat · riz paddy et tomate industrielle · vallée du fleuve"
      />
      <div className="-mt-9 space-y-3 px-6">
        <div className="grid grid-cols-4 gap-3">
          <Kpi label="Producteurs sous contrat" value="1 240" sub="5 coopératives" />
          <Kpi label="Surfaces contractées" value="1 860 ha" sub="1 812 ha mesurés au GPS" />
          <Kpi label="Volume prévu" value="9 420 t" sub="paddy 6 390 t · tomate 3 030 t" />
          <Kpi label="Déjà collecté" value="3 180 t" sub="34 % du volume prévu" />
        </div>
        <div className="grid grid-cols-[1fr_1fr_1.1fr] gap-3">
          <Card className="space-y-2.5 py-3">
            <p className="text-[13px] font-bold">Couverture des besoins de l'usine</p>
            {[
              ["Riz paddy", 6_390, 7_600, GREEN],
              ["Tomate industrielle", 3_030, 3_900, TOMATO],
            ].map(([l, v, n, c]) => (
              <div key={l as string} className="space-y-1">
                <p className="flex justify-between text-[11px]">
                  <span>{l}</span>
                  <b>
                    {Math.round(((v as number) / (n as number)) * 100)} % ·{" "}
                    {(v as number).toLocaleString("fr-FR")} /{" "}
                    {(n as number).toLocaleString("fr-FR")} t
                  </b>
                </p>
                <Bar pct={((v as number) / (n as number)) * 100} color={c as string} />
              </div>
            ))}
            <p className="rounded-xl bg-os-gold-soft px-3 py-2 text-[10.5px] text-[#8a5a00]">
              Écart de 2 080 t : 2 coopératives à démarcher avant la prochaine campagne.
            </p>
          </Card>
          <Card className="space-y-2 py-3">
            <p className="text-[13px] font-bold">Surfaces par culture</p>
            <div className="flex items-center gap-3">
              <Donut
                parts={[
                  { label: "Riz paddy", value: 1_241, color: GREEN },
                  { label: "Tomate", value: 619, color: TOMATO },
                ]}
                center="1 860 ha"
                sub="contractés"
              />
              <Legend
                parts={[
                  { label: "Riz paddy", value: 1_241, color: GREEN },
                  { label: "Tomate", value: 619, color: TOMATO },
                ]}
                unit=" ha"
              />
            </div>
          </Card>
          <Card className="space-y-2 py-3">
            <p className="flex justify-between text-[13px] font-bold">
              À surveiller <span className="text-os-muted">3</span>
            </p>
            {[
              ["warn", "Repiquage en retard à Ndiawdoune", "11 % des surfaces · 9 jours de retard"],
              ["danger", "Stress hydrique sur 46 ha", "vu par satellite · CR Diamel"],
              ["muted", "Avances d'intrants à relancer", "18 producteurs · Union Dodel"],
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
          <div className="grid grid-cols-[1.5fr_0.8fr_0.7fr_0.7fr_0.9fr_0.9fr_0.8fr] gap-2 border-b border-os-line px-4 py-2 text-[10.5px] font-bold text-os-muted">
            <span>Coopérative</span>
            <span>Culture</span>
            <span>Contrats</span>
            <span>Surface</span>
            <span>Prévu</span>
            <span>Collecté</span>
            <span className="text-right">Suivi</span>
          </div>
          {COOPS.map(([n, c, crop, k, ha, prev, col, st]) => (
            <div
              key={n}
              className="grid grid-cols-[1.5fr_0.8fr_0.7fr_0.7fr_0.9fr_0.9fr_0.8fr] items-center gap-2 border-b border-os-line/60 px-4 py-1.5 text-[11.5px] last:border-0"
            >
              <span>
                <b>{n}</b>
                <span className="block text-[9.5px] text-os-muted">{c}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span
                  className="size-2.5 rounded-full"
                  style={{ background: crop === "riz" ? GREEN : TOMATO }}
                />
                {crop === "riz" ? "Riz paddy" : "Tomate"}
              </span>
              <span>{k}</span>
              <span>{ha} ha</span>
              <span>{prev.toLocaleString("fr-FR")} t</span>
              <span className="space-y-0.5">
                <span className="block">{col.toLocaleString("fr-FR")} t</span>
                <Bar pct={(col / prev) * 100} color={FOREST} />
              </span>
              <span className="text-right">
                <Pill tone={st === "ok" ? "ok" : "warn"}>
                  {st === "ok" ? "Dans les temps" : "En retard"}
                </Pill>
              </span>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}

/* ---------- 2. Prévision des volumes ---------- */

const WEEKS = ["S36", "S38", "S40", "S42", "S44", "S46", "S48", "S50", "S52"];

function Prevision({ satellite }: { satellite: boolean }) {
  const base = [0, 280, 900, 2_100, 3_700, 5_400, 7_100, 8_500, 9_420];
  const sat = [0, 280, 900, 2_100, 3_700, 5_250, 6_820, 8_120, 9_030];
  const forecast = satellite ? sat : base;
  return (
    <div className="absolute inset-0 overflow-hidden">
      <Band
        over={`Prévision des volumes · ${SEASON}`}
        title="Ce qui arrivera à l'usine, semaine par semaine"
        sub="Surfaces mesurées × stade des cultures × rendements de référence, corrigés par le satellite"
        roadmap
      />
      <div className="-mt-9 grid grid-cols-[1.45fr_1fr] gap-3 px-6">
        <Card className="space-y-2 py-3">
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-bold">Volumes cumulés (t)</p>
            <span
              data-demo="ajuster-satellite"
              className={cn(
                "flex items-center gap-2 rounded-full px-3 py-1 text-[10.5px] font-bold",
                satellite ? "bg-os-forest text-white" : "bg-os-surface text-os-forest",
              )}
            >
              <Satellite className="size-3.5" /> Ajuster avec le satellite
              <Toggle on={satellite} />
            </span>
          </div>
          <Lines
            labels={WEEKS}
            marker={4}
            band={{
              low: forecast.map((v) => v * 0.93),
              high: forecast.map((v) => v * 1.06),
              color: GREEN,
            }}
            series={[
              { name: "Prévu", color: GREEN, values: forecast },
              {
                name: "Collecté",
                color: FOREST,
                values: [0, 260, 860, 2_040, 3_180, null, null, null, null],
              },
              {
                name: "Besoin de l'usine",
                color: GOLD,
                values: WEEKS.map((_, i) => i * 1_440),
                dashed: true,
              },
            ]}
            height={150}
          />
          <p className="text-[10px] text-os-muted">
            Bande : marge de la prévision. Repère : aujourd'hui (semaine 44).
          </p>
        </Card>
        <div className="space-y-3">
          <Card className="py-3">
            <p className="text-[11px] text-os-muted">Volume attendu en fin de campagne</p>
            <p className="text-[26px] leading-tight font-bold">
              {satellite ? "9 030 t" : "9 420 t"}
            </p>
            <p className="text-[10.5px] text-os-muted">
              {satellite
                ? "−390 t après analyse des images Sentinel-2"
                : "selon les rendements de référence"}
            </p>
          </Card>
          <Card className="space-y-1.5 py-3">
            <p className="text-[12px] font-bold">Par zone</p>
            {[
              ["Ndiayène Pendao", "2 480 t", satellite ? "−4 %" : "", "Stress hydrique sur 46 ha"],
              ["Dodel", "2 150 t", "", "Conforme"],
              ["Ndiawdoune", "1 760 t", satellite ? "−9 %" : "", "Repiquage tardif"],
              ["Guédé", "1 640 t", "", "Conforme"],
              ["Démette", "1 390 t", satellite ? "−6 %" : "", "Vigueur en baisse"],
            ].map(([z, v, d, note]) => (
              <p
                key={z}
                className="flex items-center justify-between gap-2 border-b border-os-line/60 py-1 text-[11px] last:border-0"
              >
                <span>
                  <b>{z}</b>
                  <span className="block text-[9.5px] text-os-muted">{note}</span>
                </span>
                <span className="flex items-center gap-1.5">
                  {d && <Pill tone="warn">{d}</Pill>}
                  <b>{v}</b>
                </span>
              </p>
            ))}
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ---------- 3. Contrats producteurs ---------- */

const FARMERS: [string, string, string, string, string, string, "ok" | "warn" | "muted"][] = [
  ["Moussa Ba", "PAI-SN-4KQ7", "CR Diamel", "2,4 ha", "14,4 t", "Remboursée", "ok"],
  ["Coumba Sall", "PAI-SN-8RT2", "CR Diamel", "1,8 ha", "10,8 t", "En cours", "warn"],
  ["Alioune Diop", "PAI-SN-2MW9", "Union Dodel", "3,1 ha", "18,6 t", "En cours", "warn"],
  ["Fatou Niang", "PAI-SN-6HD3", "Coop. Guédé", "1,2 ha", "33,6 t", "Remboursée", "ok"],
  ["Ousmane Kane", "PAI-SN-9PL5", "GIE Ndiawdoune", "2,0 ha", "12,0 t", "À relancer", "muted"],
  ["Awa Thiam", "PAI-SN-3XC8", "GIE Démette", "0,9 ha", "25,2 t", "Remboursée", "ok"],
];

function Contrats({ open }: { open: boolean }) {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <Band
        over={`Contrats producteurs · ${SEASON}`}
        title="1 240 contrats, chacun rattaché à ses parcelles"
        sub="Volume engagé, avances d'intrants et qualité attendue, suivis jusqu'à la livraison"
      />
      <div className="-mt-9 px-6">
        <Card className="p-0">
          <div className="grid grid-cols-[1.3fr_1fr_1.1fr_0.7fr_0.8fr_0.9fr] gap-2 border-b border-os-line px-4 py-2 text-[10.5px] font-bold text-os-muted">
            <span>Producteur</span>
            <span>AgroID</span>
            <span>Coopérative</span>
            <span>Surface</span>
            <span>Volume engagé</span>
            <span className="text-right">Avance d'intrants</span>
          </div>
          {FARMERS.map(([n, id, c, ha, v, adv, tone], i) => (
            <div
              key={id}
              data-demo={i === 0 ? "contrat-ba" : undefined}
              className={cn(
                "grid grid-cols-[1.3fr_1fr_1.1fr_0.7fr_0.8fr_0.9fr] items-center gap-2 border-b border-os-line/60 px-4 py-2 text-[11.5px] last:border-0",
                i === 0 && open && "bg-os-gold-soft/60",
              )}
            >
              <b>{n}</b>
              <span className="font-mono text-[10.5px] text-os-forest">{id}</span>
              <span>{c}</span>
              <span>{ha}</span>
              <span>{v}</span>
              <span className="text-right">
                <Pill tone={tone}>{adv}</Pill>
              </span>
            </div>
          ))}
        </Card>
      </div>
      {open && (
        <div className="absolute top-3 right-3 bottom-3 w-[330px] animate-rise space-y-3 overflow-hidden rounded-[18px] bg-white p-4 shadow-2xl ring-1 ring-os-line">
          <div className="flex items-center justify-between">
            <span>
              <span className="block text-[10px] text-os-muted">Contrat de production</span>
              <b className="text-[15px]">Moussa Ba · CR Diamel</b>
            </span>
            <Roadmap light />
          </div>
          <PdfRows
            rows={[
              ["Culture", "Riz paddy · variété Sahel 108"],
              ["Parcelle", "PAI-SN-4KQ7 · 2,4 ha mesurés au GPS"],
              ["Volume engagé", "14,4 t (6 t/ha)"],
              ["Qualité", "Humidité ≤ 14 % · impuretés ≤ 2 %"],
              ["Avance d'intrants", "Semences 240 kg · urée 6 sacs · NPK 4 sacs"],
              ["Remboursement", "Déduit du paiement à la livraison"],
            ]}
          />
          <div className="space-y-1.5 rounded-xl bg-os-surface p-3">
            <p className="text-[11px] font-bold">Suivi de la parcelle</p>
            {[
              ["Repiquage", "Fait le 18/08", true],
              ["Fertilisation de fond", "Faite le 25/08", true],
              ["Visite de l'agent", "12/10 · aucun problème", true],
              ["Récolte prévue", "vers le 20/11", false],
            ].map(([k, v, done]) => (
              <p key={k as string} className="flex items-center gap-2 text-[10.5px]">
                <span
                  className={cn(
                    "grid size-4 place-items-center rounded-full",
                    done ? "bg-os-leaf text-white" : "bg-os-subtle",
                  )}
                >
                  {done ? <Check className="size-2.5" /> : null}
                </span>
                <span className="flex-1">{k}</span>
                <span className="text-os-muted">{v}</span>
              </p>
            ))}
          </div>
          <p className="flex items-center gap-2 rounded-xl border border-os-line px-3 py-2 text-[10.5px]">
            <ClipboardCheck className="size-4 text-os-leaf" />
            Signé par le producteur sur l'application de l'agent, le 02/08/2026
          </p>
        </div>
      )}
    </div>
  );
}

/* ---------- 4. Réception et pesée ---------- */

function Collecte({ step }: { step: number }) {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="flex items-center gap-4 bg-white px-5 py-3 shadow-sm">
        <span>
          <span className="block text-[10px] text-os-muted">Réception · Usine de Richard-Toll</span>
          <b className="text-[15px]">Nouvelle livraison</b>
        </span>
        <Steps names={["Producteur", "Pesée", "Qualité", "Lot"]} done={step} />
      </div>
      <div className="grid grid-cols-[1fr_1.1fr] gap-4 p-5">
        <Card className="space-y-3">
          <p className="text-[12px] font-bold">Producteur et contrat</p>
          <div className="flex items-center gap-3 rounded-xl bg-os-surface p-3">
            <span
              data-demo="scanner"
              className="grid size-12 place-items-center rounded-xl bg-os-forest text-os-gold"
            >
              <QrCode className="size-6" />
            </span>
            <span>
              <b className="block text-[13px]">Moussa Ba</b>
              <span className="text-[10.5px] text-os-muted">
                Carte AgroID PAI-SN-4KQ7 scannée · contrat de 14,4 t
              </span>
            </span>
          </div>
          {step >= 1 && (
            <div className="animate-rise space-y-1">
              <p className="text-[11px] text-os-muted">Poids net mesuré par la bascule</p>
              <p className="text-[34px] leading-none font-bold">
                14 280 <span className="text-[16px]">kg</span>
              </p>
              <p className="text-[10.5px] text-os-muted">99 % du volume engagé · 3 sacs refusés</p>
            </div>
          )}
        </Card>
        <Card className="space-y-2.5">
          <p className="text-[12px] font-bold">Contrôle qualité</p>
          {[
            ["Humidité", "13,2 %", "≤ 14 %"],
            ["Impuretés", "1,4 %", "≤ 2 %"],
            ["Grains brisés", "6 %", "≤ 8 %"],
          ].map(([k, v, rule]) => (
            <p
              key={k}
              className="flex items-center justify-between rounded-xl bg-os-surface px-3 py-2 text-[11.5px]"
            >
              <span>
                {k} <span className="text-[10px] text-os-muted">({rule})</span>
              </span>
              {step >= 2 ? (
                <span className="flex animate-rise items-center gap-1.5">
                  <b>{v}</b> <Pill tone="ok">Conforme</Pill>
                </span>
              ) : (
                <span className="text-os-muted">en attente</span>
              )}
            </p>
          ))}
          <span
            data-demo="valider-pesee"
            className={cn(
              "mt-1 flex items-center justify-center gap-2 rounded-full py-2 text-[12px] font-bold",
              step >= 3 ? "bg-os-surface text-os-forest" : "bg-os-forest text-white",
            )}
          >
            {step >= 3 ? (
              <>
                <Check className="size-4" /> Lot L-2026-118 créé
              </>
            ) : (
              "Valider la livraison"
            )}
          </span>
        </Card>
      </div>
      {step >= 3 && (
        <Toast icon={Zap}>Automatisation : paiement de Moussa Ba calculé, avance déduite</Toast>
      )}
    </div>
  );
}

/* ---------- 5. Traçabilité d'un lot ---------- */

function Lot({ step }: { step: number }) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#e6ece6]">
      <div className="flex items-center gap-3 bg-white px-5 py-2.5 shadow-sm">
        <span>
          <span className="block text-[10px] text-os-muted">Traçabilité › Riz paddy</span>
          <b className="text-[15px]">Lot L-2026-118 · 86,4 t</b>
        </span>
        <span
          data-demo="certificat"
          className={cn(
            "ml-auto flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold",
            step >= 1 ? "bg-os-forest text-white" : "border border-os-forest text-os-forest",
          )}
        >
          <Download className="size-3.5" /> Certificat d'origine (PDF)
        </span>
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-5 p-5">
        <div className="space-y-3">
          <Card className="space-y-1.5 py-3">
            <p className="text-[12px] font-bold">6 parcelles d'origine</p>
            {FARMERS.slice(0, 5).map(([n, id, c, ha]) => (
              <p
                key={id}
                className="flex items-center gap-2 border-b border-os-line/60 py-1 text-[11px] last:border-0"
              >
                <Fingerprint className="size-3.5 text-os-leaf" />
                <span className="font-mono text-[10px] text-os-forest">{id}</span>
                <span className="flex-1">
                  {n} · {c}
                </span>
                <span className="text-os-muted">{ha}</span>
              </p>
            ))}
          </Card>
          <Card className="space-y-1.5 py-3">
            <p className="text-[12px] font-bold">Ce qui a été fait sur ces parcelles</p>
            {[
              ["Semences certifiées", "Sahel 108 · lot ISRA 26-114"],
              ["Fertilisation", "Urée et NPK, doses de l'itinéraire technique"],
              ["Traitement", "1 fongicide homologué CSP, validé par l'agronome"],
              ["Récolte", "Pesée et qualité contrôlées à l'usine"],
            ].map(([k, v]) => (
              <p key={k} className="flex gap-2 text-[10.5px]">
                <Check className="mt-0.5 size-3.5 shrink-0 text-os-leaf" />
                <b className="w-28 shrink-0">{k}</b>
                <span className="text-os-muted">{v}</span>
              </p>
            ))}
          </Card>
        </div>
        <PdfPage footer={`Certificat d'origine · Lot L-2026-118 · ${ORG}`}>
          <PdfCover
            over="Certificat d'origine"
            title="Lot L-2026-118"
            sub={`Riz paddy · 86,4 t · ${ORG}`}
            note={step >= 1 ? "Édité le 26/11/2026 · vérifiable par QR code" : "Aperçu"}
          />
          <div className="space-y-2 px-[20px] pt-[12px]">
            <PdfEyebrow>Origine</PdfEyebrow>
            <PdfRows
              rows={[
                ["Zone", "Vallée du fleuve Sénégal"],
                ["Parcelles", "6 parcelles AgroID · 11,4 ha"],
                ["Producteurs", "6 producteurs sous contrat"],
                ["Campagne", SEASON],
              ]}
            />
            <PdfEyebrow>Pratiques</PdfEyebrow>
            <PdfRows
              rows={[
                ["Semences", "Certifiées, variété autorisée"],
                ["Traitements", "Produits homologués, validés par un agronome"],
                ["Qualité", "Humidité 13,2 % · impuretés 1,4 %"],
              ]}
            />
            <div className="flex items-center gap-2 pt-1">
              <span className="grid size-[34px] place-items-center rounded bg-os-subtle">
                <QrCode className="size-6 text-os-forest" />
              </span>
              <span className="text-[5.5px] leading-[1.5] text-os-muted">
                Chaque parcelle et chaque traitement sont consultables par l'acheteur avec ce code.
              </span>
            </div>
          </div>
        </PdfPage>
      </div>
      {step >= 2 && <Toast icon={FileText}>Certificat-L-2026-118.pdf téléchargé</Toast>}
    </div>
  );
}

/* ---------- 6. Automatisations ---------- */

const RULES: [string, string, string][] = [
  [
    "Quand une livraison est validée",
    "Calculer le paiement du producteur et déduire son avance",
    "Paiements",
  ],
  [
    "Quand un semis prend plus de 7 jours de retard",
    "Envoyer un SMS à l'agent et à la coopérative",
    "Terrain",
  ],
  [
    "Quand le satellite détecte un stress hydrique",
    "Créer une alerte pour l'agronome référent",
    "Satellite",
  ],
  ["Chaque lundi à 8 h", "Envoyer le point des volumes au directeur de l'usine", "Rapports"],
  [
    "Quand la prévision baisse de plus de 5 %",
    "Prévenir le service achats et la logistique",
    "Achats",
  ],
];

function Automatisations({ rules }: { rules: number }) {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <Band
        over="Automatisations"
        title="Les tâches qui se font toutes seules"
        sub="Des règles simples : un événement du terrain déclenche une action, sans ressaisie"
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
            ["08:42", "Paiement calculé · Moussa Ba", "14 280 kg, avance déduite"],
            ["08:00", "Point des volumes envoyé", "à la direction de l'usine"],
            ["07:15", "Alerte stress hydrique", "46 ha · agronome prévenu"],
            ["06:30", "SMS de retard envoyés", "3 agents · Ndiawdoune"],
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
            Les règles s'ajoutent à vos outils : ERP, tableurs, mobile money.
          </p>
        </Card>
      </div>
    </div>
  );
}

/* ---------- 7. Paiements des producteurs ---------- */

function Paiements({ step }: { step: number }) {
  const rows: [string, string, string, string, string][] = [
    ["Moussa Ba", "14 280 kg", "2 856 000", "−412 000", "2 444 000"],
    ["Coumba Sall", "10 540 kg", "2 108 000", "−296 000", "1 812 000"],
    ["Fatou Niang", "33 100 kg", "2 648 000", "−188 000", "2 460 000"],
    ["Awa Thiam", "24 870 kg", "1 989 600", "−154 000", "1 835 600"],
  ];
  return (
    <div className="absolute inset-0 overflow-hidden">
      <Band
        over="Paiements des producteurs"
        title="Payer à partir des pesées, avances déduites"
        sub="Lot de paiements du 26/11 · 42 producteurs · par mobile money ou virement"
        roadmap
      />
      <div className="-mt-9 space-y-3 px-6">
        <Card className="p-0">
          <div className="grid grid-cols-[1.3fr_0.9fr_1fr_1fr_1fr] gap-2 border-b border-os-line px-4 py-2 text-[10.5px] font-bold text-os-muted">
            <span>Producteur</span>
            <span>Livré</span>
            <span>Montant (FCFA)</span>
            <span>Avance déduite</span>
            <span className="text-right">Net à payer</span>
          </div>
          {rows.map(([n, kg, m, a, net]) => (
            <div
              key={n}
              className="grid grid-cols-[1.3fr_0.9fr_1fr_1fr_1fr] items-center gap-2 border-b border-os-line/60 px-4 py-1.5 text-[11.5px] last:border-0"
            >
              <b>{n}</b>
              <span>{kg}</span>
              <span>{m}</span>
              <span className="text-os-danger">{a}</span>
              <b className="text-right">{net}</b>
            </div>
          ))}
          <div className="flex items-center justify-between bg-os-surface px-4 py-2 text-[11.5px]">
            <span className="text-os-muted">+ 38 autres producteurs</span>
            <b>Total : 18 640 000 FCFA</b>
          </div>
        </Card>
        <div className="flex items-center gap-3">
          <span
            data-demo="valider-paiements"
            className={cn(
              "flex items-center gap-2 rounded-full px-4 py-2 text-[12px] font-bold",
              step >= 1 ? "bg-os-surface text-os-forest" : "bg-os-forest text-white",
            )}
          >
            {step >= 1 ? <Check className="size-4" /> : <Send className="size-4" />}
            {step >= 1 ? "Lot validé par la direction financière" : "Valider le lot de paiements"}
          </span>
          <span className="flex items-center gap-1.5 text-[10.5px] text-os-muted">
            <Factory className="size-3.5" /> Double validation : achats puis finances
          </span>
        </div>
      </div>
      {step >= 2 && (
        <Toast icon={Banknote}>
          42 paiements envoyés · un SMS de confirmation à chaque producteur
        </Toast>
      )}
    </div>
  );
}
