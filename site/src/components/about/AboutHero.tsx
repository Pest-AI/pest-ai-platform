import { ArrowDown, Fingerprint, Layers, MapPin, Volume2 } from "lucide-react";
import { FIGURES, fmt } from "@/content/figures";
import fieldAsset from "@/assets/site/field_team_farmer.jpg.asset.json";
import dashAsset from "@/assets/site/pestai_os_dashboard.png.asset.json";
import { LOCATION } from "@/components/landing/shared";

const PILLARS = [
  {
    icon: Fingerprint,
    verb: "Identifier",
    text: "Chaque parcelle reçoit une identité numérique unique et durable avec AgroID.",
  },
  {
    icon: Layers,
    verb: "Comprendre",
    text: "Terrain, satellite et climat réunis dans PEST AI Cloud et PEST AI OS.",
  },
  {
    icon: Volume2,
    verb: "Agir",
    text: "Des décisions claires, transmises jusqu'aux producteurs dans leur langue.",
  },
];

export function AboutHero() {
  return (
    <section id="top" className="relative isolate overflow-hidden bg-forest-deep text-on-dark">
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 -z-10 h-[46rem] bg-hero-glow md:h-[52rem]"
      />
      <div
        aria-hidden
        className="absolute -right-40 top-24 -z-10 h-[34rem] w-[34rem] rounded-full bg-leaf/20 blur-3xl"
      />

      <div className="mx-auto grid max-w-[88rem] items-center gap-14 px-5 pt-32 pb-16 md:px-10 md:pt-40 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:pb-24">
        <div>
          <p className="glass-dark inline-flex animate-rise items-center gap-2.5 rounded-full px-4 py-2 text-sm font-medium">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sun opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-sun" />
            </span>
            À propos de PEST AI
          </p>

          <h1
            className="mt-8 animate-rise text-[2.6rem] leading-[1.02] md:text-6xl lg:text-[4.6rem]"
            style={{ animationDelay: "120ms" }}
          >
            L'intelligence agricole africaine,{" "}
            <span className="text-sun">construite depuis le terrain.</span>
          </h1>

          <p
            className="mt-7 max-w-xl animate-rise text-lg leading-relaxed text-on-dark-soft md:text-xl"
            style={{ animationDelay: "240ms" }}
          >
            PEST AI est une infrastructure d'intelligence agricole. Nous donnons à chaque parcelle
            une identité numérique et transformons les réalités du terrain en décisions utiles, pour
            ceux qui produisent, accompagnent et financent l'agriculture.
          </p>

          <div
            className="mt-9 flex animate-rise flex-wrap items-center gap-x-8 gap-y-4"
            style={{ animationDelay: "320ms" }}
          >
            <a
              href="#equipe"
              className="inline-flex items-center gap-2 rounded-full bg-sun px-6 py-3.5 text-sm font-semibold text-sun-foreground transition-transform hover:-translate-y-0.5"
            >
              Rencontrer l'équipe <ArrowDown className="h-4 w-4" />
            </a>
            <p className="inline-flex items-center gap-2 text-sm font-medium text-on-dark-soft">
              <MapPin className="h-4 w-4 text-sun" /> {LOCATION}
            </p>
          </div>
        </div>

        <div className="relative animate-rise" style={{ animationDelay: "300ms" }}>
          <div className="relative overflow-hidden rounded-[2.25rem] ring-1 ring-line-dark">
            <img
              src={fieldAsset.url}
              alt="L'équipe PEST AI aux côtés d'un producteur dans sa parcelle"
              fetchPriority="high"
              className="aspect-[4/3] w-full object-cover lg:aspect-[5/4]"
            />
            <div
              aria-hidden
              className="absolute inset-0 bg-gradient-to-t from-forest-deep/70 via-transparent to-transparent"
            />
            <p className="absolute bottom-5 right-5 max-w-[14rem] text-right text-sm font-medium text-on-dark md:bottom-7 md:right-7">
              Au champ, avec les producteurs de la vallée du fleuve.
            </p>
          </div>
          <div className="absolute -bottom-8 -left-4 hidden w-56 overflow-hidden rounded-2xl bg-paper p-1.5 shadow-soft ring-1 ring-border sm:block md:-left-10 md:w-64">
            <img
              src={dashAsset.url}
              alt="Aperçu de PEST AI OS"
              loading="lazy"
              className="rounded-xl"
            />
          </div>
          <div className="absolute -top-5 right-5 hidden rounded-2xl bg-sun px-5 py-3 text-sun-foreground shadow-soft sm:block">
            <p className="font-display text-2xl font-semibold leading-none">
              {fmt(FIGURES.parcels)}+
            </p>
            <p className="mt-1 text-xs font-medium">parcelles identifiées</p>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[88rem] px-5 pb-20 md:px-10 md:pb-24">
        <div className="grid gap-px overflow-hidden rounded-[2rem] bg-line-dark ring-1 ring-line-dark md:grid-cols-3">
          {PILLARS.map((p) => (
            <div
              key={p.verb}
              className="group flex gap-5 bg-forest-deep p-7 transition-colors hover:bg-forest md:p-8"
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-sun text-sun-foreground">
                <p.icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="font-display text-xl font-semibold tracking-tight">{p.verb}</p>
                <p className="mt-1.5 text-[0.95rem] leading-relaxed text-on-dark-soft">{p.text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
