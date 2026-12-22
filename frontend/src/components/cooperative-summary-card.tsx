import {
  ArrowRight,
  Map as MapIcon,
  Scan,
  Users,
  UsersRound,
  ChevronRight,
  Warehouse,
} from "lucide-react";
import Link from "next/link";

export function CooperativeSummaryCard({
  orgName,
  typeLabel,
  producerCount,
  parcelCount,
  areaHa,
  activeMembers,
}: {
  orgName: string;
  typeLabel: string;
  producerCount: number | null;
  parcelCount: number | null;
  areaHa: string | number | null;
  activeMembers: number;
}) {
  const stats = [
    {
      icon: Users,
      value: producerCount === null ? "—" : String(producerCount),
      label: "Producteurs",
      href: "/producteurs",
    },
    {
      icon: MapIcon,
      value: parcelCount === null ? "—" : String(parcelCount),
      label: "Parcelles AgroID",
      href: "/parcelles",
    },
    {
      icon: Scan,
      value: areaHa === null ? "—" : `${areaHa} ha`,
      label: "Surface suivie",
      href: "/carte",
    },
    {
      icon: UsersRound,
      value: String(activeMembers),
      label: "Membres actifs",
      href: "/equipe",
    },
  ];

  return (
    <section
      aria-label="Résumé de l'organisation"
      className="mt-4 overflow-hidden rounded-2xl bg-canvas shadow-lg"
    >
      {/* En-tête : icône + type + nom de la coopérative */}
      <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:gap-4 sm:px-6 sm:py-4">
        <div className="flex min-w-0 items-center gap-3 sm:gap-3.5">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-forest sm:size-11">
            <Warehouse className="size-4.5 sm:size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-wider text-muted uppercase sm:text-[12px]">
              {typeLabel}
            </p>
            <h2 className="truncate font-display text-[18px] leading-snug font-bold text-forest sm:text-[22px]">
              {orgName}
            </h2>
          </div>
        </div>
        <span className="hidden shrink-0 text-[12px] font-medium text-muted sm:inline sm:text-[13px]">
          Vue d&apos;ensemble
        </span>
      </div>

      {/* Indicateurs cliquables : 2x2 sur mobile, 4 colonnes sur desktop */}
      <div className="grid grid-cols-2 divide-x divide-y divide-line border-y border-line lg:grid-cols-4 lg:divide-y-0">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Link
              key={stat.label}
              href={stat.href}
              className="group block px-4 py-3.5 transition-colors hover:bg-surface/70 focus-visible:bg-surface/70 focus-visible:outline-none sm:px-6 sm:py-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-forest sm:gap-2">
                  <Icon
                    className="size-4 shrink-0 text-brand-700 sm:size-4.5"
                    aria-hidden
                  />
                  <span className="font-display text-[20px] leading-none font-bold tracking-tight sm:text-[25px]">
                    {stat.value}
                  </span>
                </div>
                <ChevronRight
                  className="size-3.5 text-muted opacity-0 transition-all group-hover:translate-x-0.5 group-hover:text-forest opacity-100"
                  aria-hidden
                />
              </div>
              <p className="mt-1.5 text-[12px] font-medium text-muted group-hover:text-ink sm:text-[13.5px]">
                {stat.label}
              </p>
            </Link>
          );
        })}
      </div>

      {/* Pied de carte */}
      <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6 sm:py-3.5">
        <p className="hidden text-[13px] text-muted sm:block sm:text-[14px]">
          Les informations essentielles de votre organisation.
        </p>
        <Link
          href="/equipe"
          className="ml-auto inline-flex items-center gap-1.5 text-[13px] font-semibold text-forest hover:text-brand-700 hover:underline sm:ml-0 sm:text-[14px]"
        >
          Voir l&apos;équipe
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </section>
  );
}
