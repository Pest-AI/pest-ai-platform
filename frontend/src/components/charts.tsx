/**
 * Lot 46 : graphiques réutilisables des tableaux de bord (anneau, barres, barres empilées,
 * courbes). SVG pur, rendu côté serveur ; une infobulle native (`<title>`) donne la valeur
 * exacte au survol, et chaque graphique garde une légende lisible sans couleur.
 */

import { type Series, type Slice, fr, niceMax } from "@/lib/dashboard-charts";
import { cn } from "@/lib/utils";

/* ---------- Anneau ---------- */

function arc(
  cx: number,
  cy: number,
  r: number,
  from: number,
  to: number,
): string {
  const x0 = cx + r * Math.cos(from);
  const y0 = cy + r * Math.sin(from);
  const x1 = cx + r * Math.cos(to);
  const y1 = cy + r * Math.sin(to);
  const large = to - from > Math.PI ? 1 : 0;
  return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

export function DonutChart({
  slices,
  unit,
  centerLabel,
  className,
}: {
  slices: Slice[];
  unit: string;
  centerLabel?: string;
  className?: string;
}) {
  const total = slices.reduce((s, x) => s + x.value, 0);
  // Petites surfaces : une décimale, pour que le total et la légende restent justes.
  const digits = total < 10 ? 1 : 0;
  const gap = slices.length > 1 ? 0.035 : 0;
  let angle = -Math.PI / 2;
  return (
    <div
      className={cn("flex flex-col items-center gap-4 sm:flex-row", className)}
    >
      <div className="relative size-36 shrink-0">
        <svg
          viewBox="0 0 160 160"
          className="size-full"
          role="img"
          aria-label="Répartition"
        >
          <circle
            cx="80"
            cy="80"
            r="58"
            fill="none"
            stroke="var(--color-subtle)"
            strokeWidth="22"
          />
          {total > 0
            ? slices.map((s) => {
                const sweep = (s.value / total) * Math.PI * 2;
                const from = angle + gap / 2;
                const to = angle + sweep - gap / 2;
                angle += sweep;
                if (sweep >= Math.PI * 2 - 0.001) {
                  return (
                    <circle
                      key={s.label}
                      cx="80"
                      cy="80"
                      r="58"
                      fill="none"
                      stroke={s.color}
                      strokeWidth="22"
                    >
                      <title>{`${s.label} : ${fr(s.value)} ${unit}`}</title>
                    </circle>
                  );
                }
                return (
                  <path
                    key={s.label}
                    d={arc(80, 80, 58, from, Math.max(from + 0.001, to))}
                    fill="none"
                    stroke={s.color}
                    strokeWidth="22"
                  >
                    <title>{`${s.label} : ${fr(s.value)} ${unit}`}</title>
                  </path>
                );
              })
            : null}
        </svg>
        <span className="absolute inset-0 grid place-items-center text-center">
          <span>
            <span className="tabular block font-display text-[22px] leading-none font-bold text-ink">
              {fr(total, digits)}
            </span>
            <span className="mt-1 block text-[11px] text-muted">
              {centerLabel ?? unit}
            </span>
          </span>
        </span>
      </div>
      <ul className="w-full min-w-0 flex-1 space-y-1.5">
        {slices.map((s) => (
          <li key={s.label} className="flex items-center gap-2 text-[13px]">
            <span
              className="size-2.5 shrink-0 rounded-full"
              style={{ background: s.color }}
            />
            <span className="min-w-0 flex-1 truncate text-ink">{s.label}</span>
            <span className="tabular shrink-0 font-semibold text-ink">
              {fr(s.value, digits)} {unit}
            </span>
            <span className="tabular w-10 shrink-0 text-right text-[12px] text-muted">
              {total ? Math.round((100 * s.value) / total) : 0} %
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- Barres verticales ---------- */

export type Bar = {
  label: string;
  value: number;
  color: string;
  /** Fourchette (basse, haute) dessinée en trait fin sur la barre. */
  range?: [number, number];
  title?: string;
};

export function BarChart({
  bars,
  unit,
  height = 180,
  className,
}: {
  bars: Bar[];
  unit: string;
  height?: number;
  className?: string;
}) {
  const max = Math.max(
    0,
    ...bars.map((b) => Math.max(b.value, b.range?.[1] ?? 0)),
  );
  const { top, step } = niceMax(max);
  const ticks = Array.from(
    { length: Math.round(top / step) + 1 },
    (_, i) => i * step,
  );
  return (
    <div className={cn("w-full", className)}>
      <div className="flex gap-2">
        <div
          className="relative w-9 shrink-0 text-right text-[10.5px] text-muted"
          style={{ height }}
          aria-hidden
        >
          {ticks.map((t) => (
            <span
              key={t}
              className="tabular absolute right-0 -translate-y-1/2"
              style={{ top: `${100 - (100 * t) / top}%` }}
            >
              {fr(t, 0)}
            </span>
          ))}
        </div>
        <div className="relative flex-1" style={{ height }}>
          {ticks.map((t) => (
            <span
              key={t}
              aria-hidden
              className={cn(
                "absolute inset-x-0 border-t",
                t === 0 ? "border-line-strong" : "border-dashed border-line",
              )}
              style={{ top: `${100 - (100 * t) / top}%` }}
            />
          ))}
          <div className="absolute inset-0 flex items-end gap-[6%] px-[3%]">
            {bars.map((b) => (
              <div
                key={b.label}
                className="relative flex h-full flex-1 flex-col justify-end"
              >
                <span
                  className="tabular absolute inset-x-0 text-center text-[11.5px] font-semibold text-ink"
                  style={{
                    bottom: `calc(${(100 * Math.max(b.value, b.range?.[1] ?? 0)) / top}% + 4px)`,
                  }}
                  aria-hidden
                >
                  {fr(b.value)}
                </span>
                <span
                  className="block rounded-t-[4px]"
                  style={{
                    height: `${(100 * b.value) / top}%`,
                    background: b.color,
                  }}
                  title={b.title ?? `${b.label} : ${fr(b.value)} ${unit}`}
                />
                {b.range && b.range[1] > b.range[0] ? (
                  <span
                    aria-hidden
                    className="absolute left-1/2 w-px -translate-x-1/2 bg-ink/50"
                    style={{
                      bottom: `${(100 * b.range[0]) / top}%`,
                      height: `${(100 * (b.range[1] - b.range[0])) / top}%`,
                    }}
                  />
                ) : null}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-2 flex gap-[6%] pr-[3%] pl-[calc(2.25rem+0.5rem+3%)]">
        {bars.map((b) => (
          <span
            key={b.label}
            className="min-w-0 flex-1 truncate text-center text-[12px] text-ink"
          >
            {b.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ---------- Barres horizontales empilées (100 %) ---------- */

export type StackPart = { key: string; label: string; color: string };
export type StackRow = {
  label: string;
  values: Record<string, number>;
  note?: string;
};

export function StackedBars({
  parts,
  rows,
  className,
}: {
  parts: StackPart[];
  rows: StackRow[];
  className?: string;
}) {
  return (
    <div className={cn("space-y-3", className)}>
      <ul className="flex flex-wrap gap-x-4 gap-y-1">
        {parts.map((p) => (
          <li
            key={p.key}
            className="flex items-center gap-1.5 text-[12px] text-muted"
          >
            <span
              className="size-2.5 rounded-[3px]"
              style={{ background: p.color }}
            />
            {p.label}
          </li>
        ))}
      </ul>
      {rows.map((r) => {
        const total = parts.reduce((s, p) => s + (r.values[p.key] ?? 0), 0);
        return (
          <div key={r.label} className="flex items-center gap-3">
            <span className="w-28 shrink-0 truncate text-[13px] font-semibold text-ink sm:w-36">
              {r.label}
            </span>
            <span className="flex h-3 min-w-0 flex-1 gap-[2px] overflow-hidden rounded-full bg-subtle">
              {total
                ? parts.map((p) => {
                    const v = r.values[p.key] ?? 0;
                    return v ? (
                      <span
                        key={p.key}
                        className="h-full first:rounded-l-full last:rounded-r-full"
                        style={{
                          width: `${(100 * v) / total}%`,
                          background: p.color,
                        }}
                        title={`${r.label}, ${p.label.toLowerCase()} : ${v}`}
                      />
                    ) : null;
                  })
                : null}
            </span>
            <span className="tabular w-12 shrink-0 text-right text-[12.5px] font-semibold text-ink">
              {r.note}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- Courbes ---------- */

export function LineChart({
  labels,
  series,
  height = 170,
  className,
}: {
  labels: string[];
  series: Series[];
  height?: number;
  className?: string;
}) {
  const W = 600;
  const H = 200;
  const max = Math.max(0, ...series.flatMap((s) => s.values));
  const { top, step } = niceMax(max, 4, true);
  const ticks = Array.from(
    { length: Math.round(top / step) + 1 },
    (_, i) => i * step,
  );
  const n = Math.max(labels.length, 2);
  const x = (i: number) => 16 + (i * (W - 32)) / (n - 1);
  const y = (v: number) => H - 8 - (v / top) * (H - 24);
  return (
    <div className={cn("w-full", className)}>
      <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1">
        {series.map((s) => (
          <li
            key={s.name}
            className="flex items-center gap-1.5 text-[12px] text-muted"
          >
            <span
              className="h-[3px] w-4 rounded-full"
              style={{ background: s.color }}
            />
            {s.name}
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <div
          className="relative w-7 shrink-0 text-right text-[10.5px] text-muted"
          style={{ height }}
          aria-hidden
        >
          {ticks.map((t) => (
            <span
              key={t}
              className="tabular absolute right-0 -translate-y-1/2"
              style={{ top: `${(100 * y(t)) / H}%` }}
            >
              {fr(t, 0)}
            </span>
          ))}
        </div>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="flex-1"
          style={{ height }}
          role="img"
          aria-label={series.map((s) => s.name).join(" et ")}
        >
          {ticks.map((t) => (
            <line
              key={t}
              x1="0"
              x2={W}
              y1={y(t)}
              y2={y(t)}
              stroke={
                t === 0 ? "var(--color-line-strong)" : "var(--color-line)"
              }
              strokeDasharray={t === 0 ? undefined : "4 4"}
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {series.map((s) => (
            <g key={s.name}>
              <polyline
                points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
                fill="none"
                stroke={s.color}
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
              {s.values.map((v, i) => (
                <circle
                  key={labels[i] ?? i}
                  cx={x(i)}
                  cy={y(v)}
                  r="9"
                  fill="transparent"
                >
                  <title>{`${s.name}, semaine du ${labels[i]} : ${v}`}</title>
                </circle>
              ))}
            </g>
          ))}
        </svg>
      </div>
      <div className="mt-1.5 flex justify-between pl-9 text-[11px] text-muted">
        {labels.map((l, i) => (
          <span
            key={l}
            className={cn(i % 2 && labels.length > 6 ? "hidden sm:inline" : "")}
          >
            {l}
          </span>
        ))}
      </div>
    </div>
  );
}
