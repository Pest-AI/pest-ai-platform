import { Layers, Map as MapIcon } from "lucide-react";
import Link from "next/link";

import type { components } from "@/lib/api/schema";
import { formatArea } from "@/lib/parcels";
import { cn } from "@/lib/utils";
import { shortDate } from "@/lib/vegetation";

type OrganizationVegetation = components["schemas"]["OrganizationVegetation"];

/**
 * Lot 44B, accueil de la coopérative : « Parcelles à surveiller » d'après la dernière image
 * satellite fiable. Sans référentiel validé (lot 44C), le constat se limite à la baisse de
 * vigueur entre deux passages ; aucune recommandation n'est faite ici.
 */
export function VegetationWatch({
  data,
  className,
}: {
  data: OrganizationVegetation;
  className?: string;
}) {
  const { summary } = data;
  const drops = data.parcels.filter((p) => p.state === "drop").slice(0, 3);
  const counters = [
    {
      label: "À surveiller",
      hint: "vigueur en baisse d'au moins 15 %",
      value: summary.drop,
      tone: summary.drop ? "bg-gold text-deep" : "bg-white/10 text-white",
    },
    {
      label: "Vigueur stable",
      hint: "ou en hausse depuis le passage précédent",
      value: summary.stable,
      tone: "bg-white/10 text-white",
    },
    {
      label: "Sans image fiable",
      hint: "depuis plus de 15 jours",
      value: summary.no_image,
      tone: "border border-dashed border-white/30 text-white",
    },
  ];
  return (
    <section
      aria-label="Parcelles à surveiller"
      className={cn("rounded-[26px] bg-forest p-5 text-white", className)}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gold text-deep">
            <Layers className="size-5" aria-hidden />
          </span>
          <div>
            <h2 className="text-[18px] font-bold text-white">
              Parcelles à surveiller
            </h2>
            <p className="text-[13px] text-brand-200">
              {summary.last_pass
                ? `Satellite du ${shortDate(summary.last_pass)} · `
                : ""}
              {summary.tracked} parcelle{summary.tracked > 1 ? "s" : ""} en
              culture suivie
              {summary.tracked > 1 ? "s" : ""}
            </p>
          </div>
        </div>
        <Link
          href="/carte"
          className="inline-flex h-9 items-center gap-2 rounded-full bg-white/10 px-4 text-[13px] font-semibold text-white hover:bg-white/20"
        >
          <MapIcon className="size-4" aria-hidden />
          Voir sur la carte
        </Link>
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
        {counters.map((c) => (
          <div key={c.label} className={cn("rounded-2xl px-4 py-3", c.tone)}>
            <dd className="tabular font-mono text-[26px] leading-8 font-bold">
              {c.value}
            </dd>
            <dt className="text-[13px] font-semibold">{c.label}</dt>
            <p className="mt-0.5 hidden text-[11.5px] opacity-80 sm:block">
              {c.hint}
            </p>
          </div>
        ))}
      </dl>

      {drops.length ? (
        <ul className="mt-3 space-y-2">
          {drops.map((p) => (
            <li key={p.id}>
              <Link
                href={`/parcelles/${p.id}`}
                className="flex items-center gap-3 rounded-2xl bg-canvas px-4 py-3 text-ink hover:bg-surface"
              >
                <span
                  className="size-2.5 shrink-0 rounded-full bg-gold"
                  aria-hidden
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold">
                    {p.local_name || p.agroid || "Parcelle"} ·{" "}
                    {p.crop.toLowerCase()}
                    {p.area_m2 ? `, ${formatArea(String(p.area_m2))}` : ""}
                  </span>
                  <span className="block truncate text-[12.5px] text-muted">
                    Vigueur {p.change_pct?.toLocaleString("fr-FR")} % depuis le
                    passage précédent
                    {p.observed_on
                      ? ` · image du ${shortDate(p.observed_on)}`
                      : ""}
                  </span>
                </span>
                <span className="shrink-0 text-[12.5px] font-semibold text-warning">
                  À vérifier sur le terrain
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 rounded-2xl bg-white/5 px-4 py-3 text-[13px] text-brand-100">
          {summary.tracked
            ? "Aucune baisse de vigueur sur les derniers passages."
            : "Les parcelles seront suivies dès qu'un cycle de culture est en cours."}
        </p>
      )}
    </section>
  );
}
