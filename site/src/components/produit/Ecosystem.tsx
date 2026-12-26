import { Database, Fingerprint } from "lucide-react";
import { cn } from "@/lib/utils";
import { Laptop, Phone } from "./Devices";
import { SPACES, type Space } from "./spaces";

const byId = (id: string) => SPACES.find((s) => s.id === id) as Space;

/** Étiquette sous un appareil : l'outil et pour qui il est fait. */
function Label({ space, className }: { space: Space; className?: string }) {
  return (
    <a
      href={`#${space.id}`}
      className={cn(
        "glass-dark inline-flex items-center gap-2.5 rounded-full py-1.5 pr-4 pl-1.5 text-left transition-transform hover:-translate-y-0.5",
        className,
      )}
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sun text-sun-foreground">
        <space.icon className="size-4" aria-hidden />
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-semibold">{space.tab}</span>
        <span className="block text-[0.72rem] text-on-dark-soft">{space.audience}</span>
      </span>
    </a>
  );
}

/** Le cœur : une seule base de données, rattachée à l'AgroID de chaque parcelle. */
function Hub({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-2xl border border-sun/40 bg-forest-deep/90 px-4 py-3 shadow-pill backdrop-blur",
        className,
      )}
    >
      <span className="relative grid size-11 shrink-0 place-items-center rounded-xl bg-sun text-sun-foreground">
        <span className="absolute inset-0 animate-ping rounded-xl bg-sun/40 [animation-duration:2.4s]" />
        <Fingerprint className="relative size-5" aria-hidden />
      </span>
      <span className="text-left leading-tight">
        <span className="block text-sm font-semibold">PEST AI OS</span>
        <span className="flex items-center gap-1.5 text-[0.75rem] text-on-dark-soft">
          <Database className="size-3" aria-hidden /> Une seule base, chaque parcelle a son AgroID
        </span>
      </span>
    </div>
  );
}

/**
 * Haut de la page Produit : les cinq outils réunis autour d'une même base de données.
 * Les appareils montrent de vrais écrans de l'espace de démonstration.
 */
export function Ecosystem() {
  const agent = byId("espace-agent");
  const producteur = byId("espace-producteur");
  const coop = byId("espace-cooperative");
  const agro = byId("espace-agronome");
  const ong = byId("espace-ong");

  return (
    <div className="rounded-[2rem] border border-line-dark bg-on-dark/[0.03] p-5 md:p-8">
      {/* Grand écran : composition fixe autour du centre */}
      <div className="relative hidden aspect-[16/8.6] lg:block">
        <svg
          aria-hidden
          viewBox="0 0 1600 860"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
        >
          {[
            "M265 735 C 450 765, 650 775, 835 775",
            "M440 655 C 560 705, 700 750, 835 775",
            "M835 472 L835 775",
            "M1190 400 C 1050 500, 930 690, 835 775",
            "M1125 700 C 1010 730, 910 760, 835 775",
          ].map((d) => (
            <path
              key={d}
              d={d}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeDasharray="6 8"
              className="animate-[dash_2.5s_linear_infinite] text-sun/45"
            />
          ))}
        </svg>

        {/* Applications mobiles, à gauche */}
        <div className="absolute top-[3%] left-[2%] w-[13%] -rotate-3">
          <Phone screen={agent.screens[0]!} />
        </div>
        <div className="absolute top-[24%] left-[15.5%] w-[13%] rotate-2">
          <Phone screen={producteur.screens[0]!} />
        </div>
        <Label space={agent} className="absolute top-[78%] left-[0%]" />
        <Label space={producteur} className="absolute top-[88%] left-[12%]" />

        {/* Espace coopérative, au centre */}
        <div className="absolute top-[1%] left-[31%] w-[38%]">
          <Laptop screen={coop.screens[0]!} />
          <div className="mt-4 flex justify-center">
            <Label space={coop} />
          </div>
        </div>

        {/* Espaces agronome et ONG, à droite */}
        <div className="absolute top-[3%] right-[1%] w-[27%]">
          <Laptop screen={agro.screens[0]!} />
          <Label space={agro} className="mt-3" />
        </div>
        <div className="absolute top-[47%] right-[4%] w-[27%]">
          <Laptop screen={ong.screens[0]!} />
          <Label space={ong} className="mt-3" />
        </div>

        <Hub className="absolute bottom-[4%] left-1/2 -translate-x-1/2" />
      </div>

      {/* Petits écrans : les mêmes outils, en grille */}
      <div className="lg:hidden">
        <div className="flex justify-center">
          <Hub />
        </div>
        <div className="mt-6">
          <Laptop screen={coop.screens[0]!} />
          <div className="mt-3 flex justify-center">
            <Label space={coop} />
          </div>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-4">
          {[agent, producteur].map((s) => (
            <div key={s.id} className="flex flex-col items-center gap-3">
              <Phone screen={s.screens[0]!} className="w-[78%]" />
              <Label space={s} className="max-w-full" />
            </div>
          ))}
        </div>
        <div className="mt-8 grid gap-6 sm:grid-cols-2">
          {[agro, ong].map((s) => (
            <div key={s.id} className="flex flex-col items-center gap-3">
              <Laptop screen={s.screens[0]!} />
              <Label space={s} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
