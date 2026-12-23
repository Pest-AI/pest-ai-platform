import {
  Eye,
  Landmark,
  Languages,
  Route as RouteIcon,
  Compass,
  MapPin,
  type LucideIcon,
} from "lucide-react";
import fieldAsset from "@/assets/site/field_team_farmer.jpg.asset.json";
import { cn } from "@/lib/utils";
import { Eyebrow, Reveal } from "./shared";

const POINTS: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Compass,
    title: "Des décisions mieux éclairées",
    text: "Chaque choix agricole s'appuie sur la réalité de la parcelle.",
  },
  {
    icon: RouteIcon,
    title: "Des parcelles traçables",
    text: "L'histoire de chaque parcelle est documentée et suivie dans le temps.",
  },
  {
    icon: Eye,
    title: "Une production plus visible",
    text: "Ce qui se passe au champ devient lisible, de la parcelle au territoire.",
  },
  {
    icon: Languages,
    title: "Une intelligence plus accessible",
    text: "Des conseils compréhensibles par tous, y compris dans nos langues.",
  },
  {
    icon: Landmark,
    title: "Des financements mieux évalués",
    text: "Banques et assurances décident sur la base d'informations fiables.",
  },
];

function PointCard({
  point,
  index,
  featured,
  className,
}: {
  point: (typeof POINTS)[number];
  index: number;
  featured?: boolean;
  className?: string;
}) {
  return (
    <Reveal
      delay={index * 90}
      className={cn(
        "group relative flex flex-col justify-between overflow-hidden rounded-[1.75rem] p-6 transition-transform duration-500 hover:-translate-y-1 md:p-8",
        featured ? "bg-ink-leaf text-on-dark" : "bg-paper ring-1 ring-border hover:ring-leaf/40",
        className,
      )}
    >
      <div className="flex items-start justify-between">
        <span
          className={cn(
            "grid place-items-center rounded-2xl transition-colors duration-500",
            featured
              ? "h-14 w-14 bg-sun text-sun-foreground"
              : "h-12 w-12 bg-leaf-soft text-leaf group-hover:bg-leaf group-hover:text-on-dark",
          )}
        >
          <point.icon className={featured ? "h-6 w-6" : "h-5 w-5"} />
        </span>
        <span
          className={cn(
            "font-display text-sm font-semibold tabular-nums",
            featured ? "text-on-dark-soft" : "text-ink-soft",
          )}
        >
          0{index + 1}
        </span>
      </div>
      <div className={featured ? "mt-16 md:mt-24" : "mt-10"}>
        <h3
          className={cn("leading-[1.1]", featured ? "text-3xl md:text-[2.6rem]" : "text-[1.4rem]")}
        >
          {point.title}
        </h3>
        <p
          className={cn(
            "mt-3 leading-relaxed",
            featured ? "max-w-md text-lg text-on-dark-soft" : "text-[0.95rem] text-ink-soft",
          )}
        >
          {point.text}
        </p>
      </div>
    </Reveal>
  );
}

export function Impact() {
  const [first, ...rest] = POINTS;
  return (
    <section id="impact" className="scroll-mt-16 bg-mist py-20 md:py-32">
      <div className="mx-auto max-w-[88rem] px-5 md:px-10">
        <Reveal className="mx-auto max-w-4xl text-center">
          <Eyebrow className="justify-center">Impact</Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.04] md:text-6xl">
            Des données mieux structurées.{" "}
            <span className="text-leaf">Des décisions mieux éclairées.</span>
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-ink-soft md:text-xl">
            Cinq bénéfices concrets, du champ jusqu'aux décisions de financement.
          </p>
        </Reveal>

        <div className="mt-14 grid gap-3 sm:grid-cols-2 md:mt-20 lg:grid-cols-4 lg:gap-4">
          {/* Field photo */}
          <Reveal className="relative min-h-[22rem] overflow-hidden rounded-[1.75rem] sm:col-span-2 lg:min-h-[28rem]">
            <img
              src={fieldAsset.url}
              alt="Équipe PEST AI et producteur sur une parcelle au Sénégal"
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1.2s] hover:scale-[1.03]"
            />
            <div
              aria-hidden
              className="absolute inset-0 bg-gradient-to-t from-forest-deep/85 via-forest-deep/10 to-transparent"
            />
            <div className="absolute inset-x-5 bottom-5 flex flex-wrap items-end justify-between gap-3 text-on-dark md:inset-x-8 md:bottom-8">
              <p className="max-w-sm font-display text-2xl font-medium leading-tight tracking-tight md:text-3xl">
                L'impact se mesure d'abord au champ.
              </p>
              <span className="glass-dark inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm">
                <MapPin className="h-3.5 w-3.5 text-sun" /> Sénégal
              </span>
            </div>
          </Reveal>

          {first && <PointCard point={first} index={0} featured className="sm:col-span-2" />}

          {rest.map((p, i) => (
            <PointCard key={p.title} point={p} index={i + 1} />
          ))}
        </div>
      </div>
    </section>
  );
}
