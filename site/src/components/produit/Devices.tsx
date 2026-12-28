import { cn } from "@/lib/utils";
import type { Screen } from "./spaces";
import { useDict } from "@/i18n";
import { SPACES_EN } from "./spaces";

/** Ordinateur portable autour d'une capture du Web OS. */
export function Laptop({ screen, className }: { screen: Screen; className?: string }) {
  const L = useDict(SPACES_EN);
  return (
    <div className={cn("w-full", className)}>
      <div className="relative rounded-t-[1.1rem] bg-[#101412] p-2 pt-5 shadow-2xl ring-1 ring-white/10 md:p-2.5 md:pt-6">
        <span className="absolute top-2 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-white/25 md:top-2.5" />
        <img
          src={screen.src}
          alt={L(screen.alt)}
          width={1600}
          height={775}
          loading="lazy"
          decoding="async"
          className="block aspect-[1600/775] w-full rounded-[0.35rem] object-cover object-top"
        />
      </div>
      <div className="relative -mx-[3%] h-3 rounded-b-[0.8rem] bg-gradient-to-b from-[#dfe5e1] to-[#9aa39e] shadow-[0_18px_30px_-12px_rgba(0,0,0,0.55)] md:h-3.5">
        <span className="absolute top-0 left-1/2 h-1 w-24 -translate-x-1/2 rounded-b-md bg-[#8b948f]" />
      </div>
    </div>
  );
}

/** Téléphone autour d'un écran d'une application mobile. */
export function Phone({ screen, className }: { screen: Screen; className?: string }) {
  const L = useDict(SPACES_EN);
  return (
    <div
      className={cn(
        "rounded-[1.3rem] bg-black p-1.5 md:rounded-[2.2rem] md:p-2 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.6)] ring-1 ring-white/15",
        className,
      )}
    >
      <img
        src={screen.src}
        alt={L(screen.alt)}
        width={390}
        height={844}
        loading="lazy"
        decoding="async"
        className="block aspect-[390/844] w-full rounded-[1rem] object-cover object-top md:rounded-[1.8rem]"
      />
    </div>
  );
}

/** Deux ou trois téléphones légèrement décalés. */
export function PhoneGroup({ screens, className }: { screens: Screen[]; className?: string }) {
  const [a, b, c] = screens;
  return (
    <div className={cn("relative mx-auto flex items-end justify-center", className)}>
      {c && <Phone screen={c} className="z-0 -mr-10 mb-8 w-[30%] rotate-[-4deg] opacity-95" />}
      {a && <Phone screen={a} className="z-10 w-[36%]" />}
      {b && <Phone screen={b} className="z-0 -ml-10 mb-8 w-[30%] rotate-[4deg] opacity-95" />}
    </div>
  );
}
