import { useState, type ReactNode } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  BadgeCheck,
  Briefcase,
  CloudRain,
  FileText,
  Gauge,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { BANDS, CLAIM, CREDIT_FILE, PORTFOLIO, SCORE, bandOf, type Band } from "@/content/sfa-demo";
import { useDict } from "@/i18n";

type Tab = { id: string; label: string; icon: LucideIcon; render: () => ReactNode };

const TABS: Tab[] = [
  { id: "portefeuille", label: "Portefeuille", icon: Briefcase, render: () => <Portfolio /> },
  { id: "score", label: "Score expliqué", icon: Gauge, render: () => <ScoreView /> },
  { id: "dossier", label: "Dossier de crédit", icon: FileText, render: () => <CreditFile /> },
  { id: "sinistre", label: "Sinistre assurance", icon: CloudRain, render: () => <Claim /> },
];

const SFA_EN: Record<string, string> = {
  Portefeuille: "Portfolio",
  "Score expliqué": "Explained score",
  "Dossier de crédit": "Loan file",
  "Sinistre assurance": "Insurance claim",
  "Écrans du SFA": "SFA screens",
  "Écran de démonstration, données fictives. PEST AI informe ; la décision de crédit ou d'indemnisation reste celle de l'institution.":
    "Demonstration screen, fictitious data. PEST AI informs; the lending or claims decision remains the institution's.",
};

/**
 * Écran SFA de démonstration (lot Site 3c) : ce que voit une banque, une IMF ou un assureur.
 * Même structure que le futur module du Web OS ; données fictives (content/sfa-demo.ts).
 */
export function SfaScreen({ initial = "portefeuille" }: { initial?: string }) {
  const L = useDict(SFA_EN);
  const [tab, setTab] = useState(initial);
  const current = TABS.find((t) => t.id === tab) ?? TABS[0];
  if (!current) return null;
  return (
    <div className="overflow-hidden rounded-[1.2rem] bg-paper text-forest shadow-soft ring-1 ring-border">
      <div className="flex items-center gap-3 border-b border-border bg-mist px-4 py-2.5">
        <span className="flex gap-1.5" aria-hidden>
          <span className="size-2.5 rounded-full bg-border" />
          <span className="size-2.5 rounded-full bg-border" />
          <span className="size-2.5 rounded-full bg-border" />
        </span>
        <span className="mx-auto rounded-full bg-paper px-4 py-1 text-xs text-ink-soft">
          app.pestai.africa/financement
        </span>
        <span className="w-10" aria-hidden />
      </div>
      <div className="flex flex-col md:flex-row">
        <div
          role="tablist"
          aria-label={L("Écrans du SFA")}
          className="flex shrink-0 gap-1 overflow-x-auto bg-forest-deep p-2 md:w-52 md:flex-col md:p-3"
        >
          <p className="mb-3 hidden px-2 pt-1 font-display text-sm text-on-dark md:block">
            PEST AI <span className="text-sun">SFA</span>
          </p>
          {TABS.map((t) => {
            const on = t.id === current.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setTab(t.id)}
                className={cn(
                  "flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition focus-visible:ring-2 focus-visible:ring-sun focus-visible:outline-none",
                  on
                    ? "bg-sun font-semibold text-forest-deep"
                    : "text-on-dark-soft hover:bg-on-dark/10 hover:text-on-dark",
                )}
              >
                <t.icon className="size-4" aria-hidden /> {L(t.label)}
              </button>
            );
          })}
        </div>
        <div key={current.id} role="tabpanel" className="min-w-0 flex-1 animate-rise p-4 sm:p-6">
          {current.render()}
        </div>
      </div>
      <p className="border-t border-border bg-mist px-4 py-2.5 text-xs text-ink-soft">
        {L(
          "Écran de démonstration, données fictives. PEST AI informe ; la décision de crédit ou d'indemnisation reste celle de l'institution.",
        )}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Head({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <p className="font-display text-xl text-forest">{title}</p>
        {sub ? <p className="mt-0.5 text-sm text-ink-soft">{sub}</p> : null}
      </div>
      {right}
    </div>
  );
}

function BandChip({ band }: { band: Band }) {
  const tone: Record<Band, string> = {
    A: "bg-leaf text-on-dark",
    B: "bg-leaf-soft text-forest",
    C: "bg-sun/25 text-forest",
    D: "bg-mist text-ink-soft ring-1 ring-border",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold",
        tone[band],
      )}
    >
      {band} · {BANDS[band].label}
    </span>
  );
}

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-xl bg-mist p-3.5">
      <p className="text-xs text-ink-soft">{label}</p>
      <p className="mt-1 font-display text-2xl text-forest">{value}</p>
      {note ? <p className="mt-0.5 text-xs text-ink-soft">{note}</p> : null}
    </div>
  );
}

const ha = (n: number) => `${n.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} ha`;

function Portfolio() {
  const scores = PORTFOLIO.map((r) => r.score).sort((a, b) => a - b);
  const median = Math.round(((scores[2] ?? 0) + (scores[3] ?? 0)) / 2);
  const up = PORTFOLIO.filter((r) => r.trend > 0).length;
  return (
    <div>
      <Head
        title="Portefeuille agricole"
        sub="3 coopératives partenaires · campagne de contre-saison 2026"
      />
      <div className="grid grid-cols-3 gap-2">
        <Tile label="Producteurs suivis" value={String(PORTFOLIO.length)} />
        <Tile label="Score médian" value={String(median)} note="sur 100" />
        <Tile label="En progression" value={`${up} / ${PORTFOLIO.length}`} />
      </div>
      <div className="mt-4 overflow-x-auto rounded-xl ring-1 ring-border">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <thead className="bg-mist text-xs text-ink-soft">
            <tr>
              <th className="px-3 py-2 font-semibold">Producteur</th>
              <th className="px-3 py-2 font-semibold">Coopérative</th>
              <th className="px-3 py-2 text-right font-semibold">Surface</th>
              <th className="px-3 py-2 text-right font-semibold">Score</th>
              <th className="px-3 py-2 font-semibold">Niveau</th>
            </tr>
          </thead>
          <tbody>
            {PORTFOLIO.map((r) => (
              <tr key={r.agroid} className="border-t border-border">
                <td className="px-3 py-2.5">
                  <span className="block font-semibold text-forest">{r.name}</span>
                  <span className="block font-mono text-[0.7rem] text-ink-soft">{r.agroid}</span>
                </td>
                <td className="px-3 py-2.5 text-ink-soft">
                  {r.coop} · {r.crop}
                </td>
                <td className="px-3 py-2.5 text-right text-ink-soft">{ha(r.hectares)}</td>
                <td className="px-3 py-2.5 text-right">
                  <span className="font-semibold text-forest">{r.score}</span>{" "}
                  <span
                    className={cn(
                      "inline-flex items-center text-xs",
                      r.trend >= 0 ? "text-leaf" : "text-ink-soft",
                    )}
                  >
                    {r.trend >= 0 ? (
                      <ArrowUpRight className="size-3" aria-hidden />
                    ) : (
                      <ArrowDownRight className="size-3" aria-hidden />
                    )}
                    {r.trend > 0 ? "+" : ""}
                    {r.trend}
                  </span>
                </td>
                <td className="px-3 py-2.5">
                  <BandChip band={bandOf(r.score)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ScoreView() {
  const base = SCORE.score - SCORE.factors.reduce((s, f) => s + f.points, 0);
  const maxAbs = Math.max(...SCORE.factors.map((f) => Math.abs(f.points)));
  return (
    <div>
      <Head
        title={SCORE.name}
        sub={`${SCORE.agroid} · calculé le ${SCORE.computedOn} · ${SCORE.model}`}
        right={<BandChip band={bandOf(SCORE.score)} />}
      />
      <div className="grid gap-5 lg:grid-cols-[13rem_1fr]">
        <div className="rounded-xl bg-forest-deep p-4 text-on-dark">
          <p className="text-xs text-on-dark-soft">Score de fiabilité</p>
          <p className="mt-1 font-display text-5xl text-sun">
            {SCORE.score}
            <span className="text-lg text-on-dark-soft"> / 100</span>
          </p>
          <p className="mt-4 text-xs text-on-dark-soft">Évolution par campagne</p>
          <div className="mt-2 flex h-24 items-end gap-2">
            {SCORE.history.map((h, i) => (
              <div key={h.campaign} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-[0.7rem] font-semibold">{h.score}</span>
                <span
                  className={cn(
                    "w-full rounded-t-[4px]",
                    i === SCORE.history.length - 1 ? "bg-sun" : "bg-on-dark/30",
                  )}
                  style={{ height: `${h.score - 30}px` }}
                />
              </div>
            ))}
          </div>
          <div className="mt-1 flex gap-2">
            {SCORE.history.map((h) => (
              <span
                key={h.campaign}
                className="flex-1 text-center text-[0.6rem] leading-tight text-on-dark-soft"
              >
                {h.campaign}
              </span>
            ))}
          </div>
        </div>
        <div>
          <p className="text-sm font-semibold text-forest">Ce qui fait le score</p>
          <p className="mt-0.5 text-xs text-ink-soft">
            Point de départ : {base}. Chaque facteur vient du terrain et peut être vérifié.
          </p>
          <ul className="mt-3 space-y-2.5">
            {SCORE.factors.map((f) => (
              <li key={f.label} className="grid grid-cols-[1fr_6rem] items-center gap-3">
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-forest">{f.label}</span>
                  <span className="block text-xs text-ink-soft">{f.detail}</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-mist">
                    <span
                      className={cn(
                        "block h-full rounded-full",
                        f.points > 0 ? "bg-leaf" : "bg-sun",
                      )}
                      style={{ width: `${(Math.abs(f.points) / maxAbs) * 100}%` }}
                    />
                  </span>
                  <span
                    className={cn(
                      "w-7 text-right text-sm font-semibold",
                      f.points > 0 ? "text-leaf" : "text-forest",
                    )}
                  >
                    {f.points > 0 ? "+" : "−"}
                    {Math.abs(f.points)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function CreditFile() {
  const f = CREDIT_FILE;
  return (
    <div>
      <Head
        title="Dossier de crédit"
        sub={f.request}
        right={
          <span className="rounded-full bg-forest px-3 py-1.5 text-xs font-semibold text-on-dark">
            Exporter en PDF
          </span>
        }
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <Tile label="Demandeuse" value={f.name} note={f.member} />
        <Tile label="AgroID" value={f.agroid.slice(-8)} note={f.parcel} />
        <Tile
          label="Score SFA"
          value={`${SCORE.score} / 100`}
          note={BANDS[bandOf(SCORE.score)].label}
        />
      </div>
      <div className="mt-4 overflow-x-auto rounded-xl ring-1 ring-border">
        <table className="w-full min-w-[28rem] text-left text-sm">
          <thead className="bg-mist text-xs text-ink-soft">
            <tr>
              <th className="px-3 py-2 font-semibold">Campagne</th>
              <th className="px-3 py-2 font-semibold">Culture</th>
              <th className="px-3 py-2 text-right font-semibold">Surface</th>
              <th className="px-3 py-2 text-right font-semibold">Rendement pesé</th>
              <th className="px-3 py-2 text-right font-semibold">Vendu à la coop.</th>
            </tr>
          </thead>
          <tbody>
            {f.campaigns.map((c) => (
              <tr key={c.campaign} className="border-t border-border">
                <td className="px-3 py-2 text-forest">{c.campaign}</td>
                <td className="px-3 py-2 text-ink-soft">{c.crop}</td>
                <td className="px-3 py-2 text-right text-ink-soft">{c.area}</td>
                <td className="px-3 py-2 text-right font-semibold text-forest">{c.yield}</td>
                <td className="px-3 py-2 text-right text-ink-soft">{c.sold}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 flex items-start gap-2 rounded-xl bg-leaf-soft px-3 py-2.5 text-xs leading-snug text-forest">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-leaf" aria-hidden /> {f.consent}
      </p>
    </div>
  );
}

function Claim() {
  const max = Math.max(...CLAIM.rain.map((r) => r.mm));
  return (
    <div>
      <Head title="Dossier de sinistre" sub={`${CLAIM.parcel} · ${CLAIM.event}`} />
      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <p className="text-sm font-semibold text-forest">Pluies relevées sur la zone</p>
          <div className="mt-3 flex h-40 items-end gap-2 border-b border-border pb-1">
            {CLAIM.rain.map((r) => (
              <div key={r.day} className="flex flex-1 flex-col items-center justify-end gap-1">
                <span className="text-[0.7rem] font-semibold text-forest">{r.mm}</span>
                <span
                  className={cn(
                    "w-full max-w-9 rounded-t-[4px]",
                    r.mm >= 50 ? "bg-sun" : "bg-leaf/60",
                  )}
                  style={{ height: `${Math.max(3, (r.mm / max) * 120)}px` }}
                />
              </div>
            ))}
          </div>
          <div className="mt-1.5 flex gap-2">
            {CLAIM.rain.map((r) => (
              <span key={r.day} className="flex-1 text-center text-[0.65rem] text-ink-soft">
                {r.day}
              </span>
            ))}
          </div>
          <p className="mt-2 text-xs text-ink-soft">
            En millimètres par jour, d'après les données météo de la zone.
          </p>
        </div>
        <div>
          <p className="text-sm font-semibold text-forest">Chronologie du dossier</p>
          <ol className="mt-3 space-y-3">
            {CLAIM.timeline.map((t) => (
              <li key={t.text} className="flex gap-3">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-leaf text-on-dark">
                  <BadgeCheck className="size-3" aria-hidden />
                </span>
                <span className="text-sm">
                  <span className="block text-xs font-semibold text-leaf">{t.date}</span>
                  <span className="block text-forest">{t.text}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
