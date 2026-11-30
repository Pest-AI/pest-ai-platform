"use client";

/**
 * Choix de la campagne agricole, dans la barre du haut (maquette AI Studio).
 * Toutes les pages de l'espace s'y alignent ; « Toutes les campagnes » lève le filtre.
 */
import { CalendarRange, Check, ChevronDown } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

type Option = { id: string; name: string; status: string };

const STATUS: Record<string, string> = { active: "En cours", planned: "Prévue", closed: "Clôturée" };

export function CampaignSwitcher({ options, selected }: { options: Option[]; selected: Option | null }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const search = useSearchParams();
  const back = `${pathname}${search.size ? `?${search}` : ""}`;

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const item = (value: string, label: string, hint: string | null, active: boolean) => (
    <form key={value} action="/api/session/campagne" method="post" role="none">
      <input type="hidden" name="campaign" value={value} />
      <input type="hidden" name="back" value={back} />
      <button
        type="submit"
        role="menuitemradio"
        aria-checked={active}
        className={cn(
          "flex w-full items-center gap-3 px-4 py-2.5 text-left text-[14px] transition-colors hover:bg-surface",
          active && "bg-brand-50 font-bold text-forest",
        )}
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate">{label}</span>
          {hint ? <span className="block text-[12px] font-semibold text-muted">{hint}</span> : null}
        </span>
        {active ? <Check className="size-4 shrink-0" aria-hidden /> : null}
      </button>
    </form>
  );

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Campagne : ${selected?.name ?? "toutes les campagnes"}. Changer`}
        className={cn(
          "flex h-10 max-w-[230px] items-center gap-2 rounded-xl px-3 text-[13.5px] font-bold transition-colors",
          selected ? "bg-deep text-white hover:bg-forest" : "bg-subtle text-ink hover:bg-[#e2ebe2]",
        )}
      >
        <CalendarRange className={cn("size-4 shrink-0", selected ? "text-gold" : "text-forest")} aria-hidden />
        <span className="truncate">{selected?.name ?? "Toutes les campagnes"}</span>
        <ChevronDown className="size-4 shrink-0 opacity-70" aria-hidden />
      </button>
      {open ? (
        <div role="menu" className="absolute right-0 z-50 mt-2 w-72 overflow-hidden rounded-2xl bg-canvas py-1.5 shadow-pop">
          <p className="border-b border-line px-4 pt-1.5 pb-2.5 text-[12px] font-bold text-muted">Campagne agricole affichée</p>
          <div className="max-h-80 overflow-y-auto py-1">
            {options.map((c) => item(c.id, c.name, STATUS[c.status] ?? null, selected?.id === c.id))}
            {item("all", "Toutes les campagnes", "Sans filtre de campagne", selected === null)}
          </div>
        </div>
      ) : null}
    </div>
  );
}
