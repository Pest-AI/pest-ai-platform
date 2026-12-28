import type { ReactNode } from "react";
import {
  Bell,
  Building2,
  Check,
  ChevronDown,
  CircleHelp,
  Search,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Pièces communes aux films des espaces Agro-industrie et Financement : le cadre du Web OS
 * (barre latérale, en-tête), les cartes, les petits graphiques et les pages de document PDF.
 * Même direction artistique que le film de l'espace ONG.
 */

export type NavItem = { id: string; label: string; icon: LucideIcon };

export function Shell({
  space,
  org,
  nav,
  active,
  search,
  user,
  initials,
  bell = false,
  children,
}: {
  space: string;
  org: string;
  nav: NavItem[];
  active: string;
  search: string;
  user: string;
  initials: string;
  bell?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex h-full min-w-0 overflow-hidden rounded-[18px] bg-os-surface font-os text-os-ink">
      <aside className="flex w-[13.5rem] shrink-0 flex-col bg-os-900">
        <div className="flex h-[60px] items-center gap-2.5 px-4">
          <span className="grid size-9 place-items-center rounded-xl bg-white p-1.5">
            <img src="/images/pest-ai-mark.png" alt="" className="h-6 w-auto" />
          </span>
          <span>
            <span className="block text-[15px] leading-none font-bold text-white">
              PEST AI <span className="text-os-gold">OS</span>
            </span>
            <span className="mt-1 block text-[10px] text-os-brand-200">{space}</span>
          </span>
        </div>
        <div className="px-3 pb-3">
          <span className="flex items-center gap-2 rounded-xl bg-os-800 px-2.5 py-2 text-[11.5px] font-bold text-white">
            <Building2 className="size-3.5 text-os-gold" /> {org}
            <ChevronDown className="ml-auto size-3.5 text-white/60" />
          </span>
        </div>
        <nav className="space-y-0.5 px-3">
          {nav.map((n) => {
            const on = n.id === active;
            return (
              <span
                key={n.id}
                data-demo={`nav-${n.id}`}
                className={cn(
                  "flex h-9 items-center gap-2.5 rounded-xl px-2.5 text-[12.5px]",
                  on ? "bg-white font-bold text-os-forest shadow" : "text-white",
                )}
              >
                <n.icon className={cn("size-4", on ? "text-os-forest" : "text-os-brand-200")} />
                {n.label}
              </span>
            );
          })}
        </nav>
        <div className="mt-auto flex items-center gap-2.5 border-t border-white/10 px-5 py-3.5 text-[12px] text-white">
          <CircleHelp className="size-4 text-os-brand-200" /> Aide et support
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-[52px] shrink-0 items-center gap-3 bg-os-800 px-4">
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[11px] text-white/60">
            <Search className="size-3.5" />
            <span className="truncate">{search}</span>
          </div>
          <span className="relative grid size-8 place-items-center rounded-full bg-white/10">
            <Bell className="size-4 text-white" />
            {bell && <span className="absolute top-1 right-1 size-2 rounded-full bg-os-gold" />}
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-white py-1 pr-2.5 pl-1 text-[11px] font-bold">
            <span className="grid size-6 place-items-center rounded-full bg-os-gold text-[9px]">
              {initials}
            </span>
            {user} <ChevronDown className="size-3" />
          </span>
        </header>
        <div className="relative min-h-0 flex-1">{children}</div>
      </div>
    </div>
  );
}

/** Bandeau vert en haut d'un écran. */
export function Band({
  over,
  title,
  sub,
  roadmap = false,
}: {
  over: string;
  title: string;
  sub: string;
  roadmap?: boolean;
}) {
  return (
    <div className="rounded-bl-[28px] bg-os-forest px-6 pt-4 pb-12">
      <p className="flex items-center gap-2 text-[11px] text-os-brand-200">
        {over}
        {roadmap && <Roadmap />}
      </p>
      <p className="text-[24px] leading-tight font-bold text-white">{title}</p>
      <p className="mt-0.5 text-[11.5px] text-os-brand-200">{sub}</p>
    </div>
  );
}

/** Marque un écran de la feuille de route : il montre une fonction en préparation. */
export function Roadmap({ light = false }: { light?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-bold",
        light ? "bg-os-gold-soft text-[#8a5a00]" : "bg-os-gold text-os-900",
      )}
    >
      <Sparkles className="size-3" /> Feuille de route
    </span>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("rounded-[16px] bg-white p-4 shadow-sm", className)}>{children}</div>;
}

export function Bar({ pct, color = "#3a9442" }: { pct: number; color?: string }) {
  return (
    <span className="block h-1.5 w-full overflow-hidden rounded-full bg-os-subtle">
      <span
        className="block h-full rounded-full"
        style={{ width: `${Math.min(100, pct)}%`, background: color }}
      />
    </span>
  );
}

export function Pill({
  tone,
  children,
}: {
  tone: "ok" | "warn" | "danger" | "muted" | "info";
  children: ReactNode;
}) {
  const c = {
    ok: "bg-[#d3ead7] text-os-forest",
    warn: "bg-os-gold-soft text-[#8a5a00]",
    danger: "bg-os-danger-bg text-os-danger",
    muted: "bg-os-subtle text-os-muted",
    info: "bg-[#dbe8f7] text-[#1f4f86]",
  }[tone];
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold whitespace-nowrap", c)}>
      {children}
    </span>
  );
}

export function Kpi({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <Card className="py-3">
      <p className="text-[11px] text-os-muted">{label}</p>
      <p className="text-[22px] leading-tight font-bold">{value}</p>
      <p className="text-[10.5px] text-os-muted">{sub}</p>
    </Card>
  );
}

export type Part = { label: string; value: number; color: string };

export function Donut({
  parts,
  size = 92,
  thick = 15,
  center,
  sub,
}: {
  parts: Part[];
  size?: number;
  thick?: number;
  center: string;
  sub: string;
}) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  const r = (size - thick) / 2;
  const c = 2 * Math.PI * r;
  let acc = 0;
  return (
    <span
      className="relative inline-grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
    >
      <svg
        viewBox={`0 0 ${size} ${size}`}
        width={size}
        height={size}
        className="-rotate-90"
        aria-hidden
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#e8efe8"
          strokeWidth={thick}
        />
        {parts.map((p) => {
          const len = (p.value / total) * c;
          const el = (
            <circle
              key={p.label}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={p.color}
              strokeWidth={thick}
              strokeDasharray={`${Math.max(0, len - 2)} ${c}`}
              strokeDashoffset={-acc}
            />
          );
          acc += len;
          return el;
        })}
      </svg>
      <span className="absolute text-center leading-tight">
        <b className="block text-[14px]">{center}</b>
        <span className="block text-[8.5px] text-os-muted">{sub}</span>
      </span>
    </span>
  );
}

export function Legend({ parts, unit = "" }: { parts: Part[]; unit?: string }) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  return (
    <div className="min-w-0 flex-1 space-y-1">
      {parts.map((p) => (
        <p key={p.label} className="flex items-center gap-1.5 text-[10.5px]">
          <span className="size-2.5 shrink-0 rounded-full" style={{ background: p.color }} />
          <span className="flex-1 truncate">{p.label}</span>
          <b>
            {p.value.toLocaleString("fr-FR")}
            {unit}
          </b>
          <span className="w-8 text-right text-os-muted">
            {Math.round((p.value / total) * 100)} %
          </span>
        </p>
      ))}
    </div>
  );
}

/** Courbes simples (une couleur par série), avec une bande d'incertitude facultative. */
export function Lines({
  labels,
  series,
  band,
  height = 120,
  marker,
}: {
  labels: string[];
  series: { name: string; color: string; values: (number | null)[]; dashed?: boolean }[];
  band?: { low: number[]; high: number[]; color: string };
  height?: number;
  /** Index du repère vertical (aujourd'hui). */
  marker?: number;
}) {
  const W = 420;
  const H = height;
  const all = [
    ...series.flatMap((s) => s.values.filter((v): v is number => v !== null)),
    ...(band ? band.high : []),
  ];
  const max = Math.max(...all) * 1.08;
  const x = (i: number) => (i / (labels.length - 1)) * (W - 24) + 12;
  const y = (v: number) => H - 16 - (v / max) * (H - 26);
  const path = (vals: (number | null)[]) =>
    vals
      .map((v, i) => (v === null ? null : `${x(i)},${y(v)}`))
      .filter(Boolean)
      .map((p, i) => `${i ? "L" : "M"}${p}`)
      .join(" ");
  return (
    <div>
      <div className="mb-1 flex flex-wrap gap-3 text-[9.5px] text-os-muted">
        {series.map((s) => (
          <span key={s.name} className="flex items-center gap-1">
            <span className="h-[3px] w-3 rounded" style={{ background: s.color }} /> {s.name}
          </span>
        ))}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" aria-hidden>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1={12} x2={W - 12} y1={H * f} y2={H * f} stroke="#e8efe8" />
        ))}
        {band && (
          <path
            d={`${band.high.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join(" ")} ${band.low
              .map(
                (v, i) =>
                  `L${x(band.low.length - 1 - i)},${y(band.low[band.low.length - 1 - i] ?? v)}`,
              )
              .join(" ")} Z`}
            fill={band.color}
            opacity={0.18}
          />
        )}
        {marker !== undefined && (
          <line
            x1={x(marker)}
            x2={x(marker)}
            y1={6}
            y2={H - 16}
            stroke="#b9830a"
            strokeDasharray="3 3"
          />
        )}
        {series.map((s) => (
          <path
            key={s.name}
            d={path(s.values)}
            fill="none"
            stroke={s.color}
            strokeWidth={2}
            strokeDasharray={s.dashed ? "5 4" : undefined}
          />
        ))}
        {labels.map((l, i) => (
          <text key={l} x={x(i)} y={H - 3} fontSize="8" fill="#5b6b62" textAnchor="middle">
            {l}
          </text>
        ))}
      </svg>
    </div>
  );
}

/** Colonnes groupées : une couleur par série. */
export function Columns({
  labels,
  series,
  height = 92,
}: {
  labels: string[];
  series: { name: string; color: string; values: number[] }[];
  height?: number;
}) {
  const max = Math.max(...series.flatMap((s) => s.values));
  return (
    <div>
      <div className="mb-1 flex gap-3 text-[9.5px] text-os-muted">
        {series.map((s) => (
          <span key={s.name} className="flex items-center gap-1">
            <span className="size-2 rounded-sm" style={{ background: s.color }} /> {s.name}
          </span>
        ))}
      </div>
      <div className="flex items-end gap-2" style={{ height }}>
        {labels.map((l, i) => (
          <span key={l} className="flex h-full flex-1 flex-col items-center justify-end gap-0.5">
            <span
              className="flex w-full items-end justify-center gap-[2px]"
              style={{ height: height - 14 }}
            >
              {series.map((s) => (
                <span
                  key={s.name}
                  className="w-full max-w-[12px] rounded-t-[3px]"
                  style={{ height: `${((s.values[i] ?? 0) / max) * 100}%`, background: s.color }}
                />
              ))}
            </span>
            <span className="text-[8.5px] text-os-muted">{l}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

export function Toggle({ on }: { on: boolean }) {
  return (
    <span
      className={cn(
        "relative inline-block h-[18px] w-[32px] shrink-0 rounded-full transition-colors duration-300",
        on ? "bg-os-leaf" : "bg-[#c8d3c9]",
      )}
    >
      <span
        className={cn(
          "absolute top-[2px] size-[14px] rounded-full bg-white shadow transition-[left] duration-300",
          on ? "left-[16px]" : "left-[2px]",
        )}
      />
    </span>
  );
}

/** Notification qui apparaît en bas à droite de l'écran. */
export function Toast({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <div className="absolute right-6 bottom-4 flex animate-rise items-center gap-2 rounded-2xl bg-os-900 px-4 py-2.5 text-[11.5px] font-bold text-white shadow-2xl">
      <Icon className="size-4 text-os-gold" /> {children}
    </div>
  );
}

/** Étapes d'un assistant (rond vert coché quand l'étape est faite). */
export function Steps({ names, done }: { names: string[]; done: number }) {
  return (
    <span className="flex items-center gap-2">
      {names.map((n, i) => (
        <span key={n} className="flex items-center gap-1.5 text-[10.5px]">
          <span
            className={cn(
              "grid size-[18px] place-items-center rounded-full text-[9px] font-bold text-white",
              i < done ? "bg-os-leaf" : i === done ? "bg-os-forest" : "bg-[#c8d3c9]",
            )}
          >
            {i < done ? <Check className="size-3" /> : i + 1}
          </span>
          <b className={i === done ? "text-os-forest" : "text-os-muted"}>{n}</b>
        </span>
      ))}
    </span>
  );
}

/* ---------- Documents PDF ---------- */

export const PDF_INK = "#10231a";
export const PDF_GREEN = "#2b7334";

export function PdfPage({
  footer,
  n,
  total,
  children,
}: {
  footer?: string;
  n?: number;
  total?: number;
  children: ReactNode;
}) {
  return (
    <div
      className="relative h-[424px] w-[300px] shrink-0 overflow-hidden bg-white shadow-[0_10px_30px_-12px_rgba(0,0,0,0.35)] ring-1 ring-black/5"
      style={{ color: PDF_INK }}
    >
      {children}
      {footer && (
        <div className="absolute inset-x-[20px] bottom-[12px] flex justify-between text-[5.5px] text-os-muted">
          <span>{footer}</span>
          {n && total ? (
            <b className="text-os-gold-deep">
              {n} / {total}
            </b>
          ) : null}
        </div>
      )}
    </div>
  );
}

/** En-tête vert d'une première page de document. */
export function PdfCover({
  over,
  title,
  sub,
  note,
}: {
  over: string;
  title: string;
  sub: string;
  note: string;
}) {
  return (
    <div className="bg-[#0f2e1b] px-[20px] pt-[18px] pb-[16px] text-white">
      <div className="flex items-center gap-2">
        <span className="grid size-[16px] place-items-center rounded-[4px] bg-white">
          <img src="/images/pest-ai-mark.png" alt="" className="h-[11px]" />
        </span>
        <b className="text-[9px] leading-none">
          PEST AI <span className="text-os-gold">OS</span>
        </b>
      </div>
      <p className="mt-[16px] text-[6px] font-bold tracking-[0.2em] text-os-gold uppercase">
        {over}
      </p>
      <p className="mt-1 text-[16px] leading-[1.1] font-bold">{title}</p>
      <p className="mt-1.5 text-[7px] text-os-brand-200">{sub}</p>
      <p className="mt-0.5 text-[5.8px]">{note}</p>
    </div>
  );
}

export function PdfEyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="text-[6px] font-bold tracking-[0.2em] uppercase" style={{ color: PDF_GREEN }}>
      {children}
    </p>
  );
}

export function PdfRows({ rows }: { rows: [string, string][] }) {
  return (
    <div className="mt-1.5">
      {rows.map(([k, v]) => (
        <p key={k} className="flex gap-2 border-b border-[#dfe7df] py-[3px] text-[6px]">
          <span className="w-[68px] shrink-0 text-os-muted">{k}</span>
          <b className="flex-1">{v}</b>
        </p>
      ))}
    </div>
  );
}
