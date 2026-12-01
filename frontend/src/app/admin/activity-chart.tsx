import { bucketLabel } from "@/lib/overview";

type Point = { start: string; value: number };

/**
 * Petit histogramme d'une seule série (un multiple parmi trois) : pas de légende, le titre nomme
 * la série. Chaque colonne a une zone de survol pleine hauteur avec sa valeur (info-bulle native).
 */
export function ActivityChart({
  title,
  total,
  points,
  bucket,
}: {
  title: string;
  total: number;
  points: Point[];
  bucket: "week" | "month";
}) {
  const W = 300;
  const H = 96;
  const max = Math.max(1, ...points.map((p) => p.value));
  const step = W / Math.max(points.length, 1);
  const bar = Math.max(2, Math.min(18, step - 2));
  const first = points[0];
  const last = points.at(-1);
  const unit = bucket === "week" ? "semaine du" : "mois de";
  return (
    <figure className="min-w-0">
      <figcaption className="flex items-baseline justify-between gap-2">
        <span className="text-[13px] font-semibold">{title}</span>
        <span className="tabular font-mono text-[13px] text-muted">
          {total.toLocaleString("fr-FR")}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H + 1}`}
        className="mt-2 h-24 w-full"
        role="img"
        aria-label={`${title} : ${total} sur la période`}
      >
        <line
          x1="0"
          x2={W}
          y1={H + 0.5}
          y2={H + 0.5}
          stroke="var(--color-line)"
          strokeWidth="1"
        />
        {points.map((p, i) => {
          const h = p.value ? Math.max(3, (p.value / max) * (H - 6)) : 0;
          const x = i * step + (step - bar) / 2;
          const r = Math.min(4, bar / 2, h);
          return (
            <g key={p.start}>
              <title>{`${p.value.toLocaleString("fr-FR")} · ${unit} ${bucketLabel(p.start, bucket)}`}</title>
              <rect
                x={i * step}
                y="0"
                width={step}
                height={H}
                fill="transparent"
                className="hover:fill-[var(--color-subtle)]"
              />
              {h ? (
                <path
                  d={`M${x},${H} v${-(h - r)} q0,${-r} ${r},${-r} h${bar - 2 * r} q${r},0 ${r},${r} v${h - r} z`}
                  fill="var(--color-leaf)"
                  pointerEvents="none"
                />
              ) : null}
            </g>
          );
        })}
      </svg>
      {first && last ? (
        <div className="mt-1 flex justify-between text-[11px] text-muted">
          <span>{bucketLabel(first.start, bucket)}</span>
          <span>{bucketLabel(last.start, bucket)}</span>
        </div>
      ) : null}
    </figure>
  );
}
