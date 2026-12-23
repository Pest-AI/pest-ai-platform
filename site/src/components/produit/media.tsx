import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Médias du produit réel (lot Site 3) : captures et vidéos tournées sur l'espace de
 * démonstration de PEST AI OS (données fictives), rangées dans `public/produit/`.
 */
export const media = (name: string) => `/produit/${name}`;

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);
    const onChange = () => setReduced(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

/** Vidéo muette en boucle, lancée seulement quand elle est visible (et jamais si l'utilisateur
 * a demandé moins d'animations : l'affiche reste alors affichée). */
export function LoopVideo({
  name,
  poster,
  label,
  className,
}: {
  name: string;
  poster: string;
  label: string;
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const reduced = usePrefersReducedMotion();
  useEffect(() => {
    const video = ref.current;
    if (!video || reduced) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) void video.play().catch(() => undefined);
        else video.pause();
      },
      { threshold: 0.35 },
    );
    io.observe(video);
    return () => io.disconnect();
  }, [reduced, name]);
  return (
    <video
      key={name}
      ref={ref}
      className={cn("block h-auto w-full", className)}
      src={media(name)}
      poster={media(poster)}
      muted
      loop
      playsInline
      preload="none"
      aria-label={label}
    />
  );
}

/** Cadre de navigateur autour d'une capture ou d'une vidéo du Web OS. */
export function BrowserFrame({
  children,
  address = "app.pestai.africa",
  className,
}: {
  children: React.ReactNode;
  address?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-[1.1rem] border border-border bg-paper shadow-soft",
        className,
      )}
    >
      <div className="flex items-center gap-3 border-b border-border bg-mist px-4 py-2.5">
        <span className="flex gap-1.5" aria-hidden>
          <span className="size-2.5 rounded-full bg-border" />
          <span className="size-2.5 rounded-full bg-border" />
          <span className="size-2.5 rounded-full bg-border" />
        </span>
        <span className="mx-auto rounded-full bg-paper px-4 py-1 text-xs text-ink-soft">
          {address}
        </span>
        <span className="w-10" aria-hidden />
      </div>
      {children}
    </div>
  );
}

/** Cadre de téléphone autour d'un écran de l'app terrain. */
export function PhoneFrame({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mx-auto w-full max-w-[18.5rem] rounded-[2.6rem] bg-forest-deep p-2.5 shadow-soft ring-1 ring-line-dark",
        className,
      )}
    >
      <div className="overflow-hidden rounded-[2.1rem] bg-paper">{children}</div>
    </div>
  );
}
