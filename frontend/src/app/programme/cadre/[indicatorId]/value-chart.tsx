import { periodLabel, showValue } from "@/lib/monitoring";

type Point = {
  period_start: string;
  value?: string | null;
  masked: boolean;
};

const W = 640;
const H = 240;
const PAD = { top: 28, right: 64, bottom: 34, left: 8 };

/**
 * Lot 43B2 : valeurs d'un indicateur, période par période (une seule série, barres), avec la
 * valeur de départ en gris et la cible en trait pointillé nommé. Une période masquée (moins de
 * 5 personnes) est un cadre vide marqué « masqué ». Le tableau de la fiche donne les mêmes
 * valeurs en texte.
 */
export function ValueChart({
  values,
  frequency,
  baseline,
  target,
  unit,
}: {
  values: Point[];
  frequency: string;
  baseline: string | null;
  target: string | null;
  unit: string;
}) {
  const shown = values.slice(-8);
  const bars = [
    ...(baseline !== null
      ? [
          {
            key: "depart",
            label: "Départ",
            value: Number(baseline),
            masked: false,
            base: true,
          },
        ]
      : []),
    ...shown.map((v) => ({
      key: v.period_start,
      label: periodLabel(v.period_start, frequency),
      value: v.masked || v.value == null ? null : Number(v.value),
      masked: v.masked,
      base: false,
    })),
  ];
  const numbers = bars
    .map((b) => b.value)
    .filter((n): n is number => n !== null);
  const t = target !== null ? Number(target) : null;
  const max = Math.max(1, ...numbers, t ?? 0) * 1.1;
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const slot = plotW / Math.max(bars.length, 1);
  const barW = Math.min(64, slot - 12);
  const y = (n: number) => PAD.top + plotH - (n / max) * plotH;
  const last = bars.length - 1;

  if (!shown.length)
    return (
      <p className="py-10 text-center text-[14px] text-muted">
        Pas encore de valeur calculée.
      </p>
    );

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full"
      role="img"
      aria-label={`Valeurs par période, en ${unit}${t !== null ? `, cible ${t}` : ""}`}
    >
      <line
        x1={PAD.left}
        x2={W - PAD.right}
        y1={PAD.top + plotH}
        y2={PAD.top + plotH}
        className="stroke-line-strong"
        strokeWidth={1}
      />
      {bars.map((b, i) => {
        const x = PAD.left + i * slot + (slot - barW) / 2;
        const cx = x + barW / 2;
        const top = b.value !== null ? y(b.value) : PAD.top + plotH - 24;
        const h = PAD.top + plotH - top;
        const tip = `${b.label} : ${b.masked ? "masqué (moins de 5 personnes)" : showValue({ value: b.value === null ? null : String(b.value), masked: false }, unit)}`;
        return (
          <g key={b.key}>
            <title>{tip}</title>
            {b.value === null && !b.masked ? null : b.masked ? (
              <rect
                x={x}
                y={top}
                width={barW}
                height={h}
                rx={4}
                fill="none"
                strokeDasharray="4 3"
                className="stroke-line-strong"
              />
            ) : (
              <path
                d={`M${x},${top + Math.min(4, h)} q0,-4 4,-4 h${barW - 8} q4,0 4,4 V${PAD.top + plotH} H${x} Z`}
                className={
                  b.base
                    ? "fill-[#dfe7df]"
                    : i === last
                      ? "fill-brand-800"
                      : "fill-brand-700"
                }
              />
            )}
            {i === 0 || i === last || b.masked ? (
              <text
                x={cx}
                y={top - 6}
                textAnchor="middle"
                className={
                  i === last
                    ? "fill-ink text-[12px] font-bold"
                    : "fill-muted text-[11px]"
                }
              >
                {b.masked
                  ? "masqué"
                  : showValue({
                      value: b.value === null ? null : String(b.value),
                      masked: false,
                    })}
              </text>
            ) : null}
            <text
              x={cx}
              y={H - 12}
              textAnchor="middle"
              className={
                i === last
                  ? "fill-ink text-[11.5px] font-bold"
                  : "fill-muted text-[11.5px]"
              }
            >
              {b.label}
            </text>
          </g>
        );
      })}
      {t !== null ? (
        <g>
          <line
            x1={PAD.left}
            x2={W - PAD.right + 4}
            y1={y(t)}
            y2={y(t)}
            stroke="#b9830a"
            strokeWidth={2}
            strokeDasharray="6 4"
          />
          <text
            x={W - PAD.right + 8}
            y={y(t) + 4}
            className="fill-ink text-[11.5px] font-bold"
          >
            Cible
          </text>
        </g>
      ) : null}
    </svg>
  );
}
