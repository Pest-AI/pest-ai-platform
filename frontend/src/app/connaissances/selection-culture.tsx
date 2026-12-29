"use client";

import { Check, ChevronDown, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { CropIcon } from "@/components/crop-icon";
import { cn } from "@/lib/utils";

export type CropOption = {
  code: string;
  name: string;
  icon?: string | null;
  validated: unknown;
  issues: unknown;
  ai_supported?: unknown;
};

export function CultureSelect({
  crops,
  value,
  currentQuery,
  className,
  onSelect,
}: {
  crops: CropOption[];
  value: string;
  /** Paramètres actuels (q, zone, type, statut, mes) pour ne pas les perdre au changement de culture */
  currentQuery: Record<string, string | undefined>;
  className?: string;
  onSelect?: (code?: string) => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);

  function updateCoords() {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const menuWidth = Math.min(288, window.innerWidth - 24);
    const maxLeft = window.innerWidth - menuWidth - 12;
    setCoords({
      top: rect.bottom + 6,
      left: Math.max(12, Math.min(rect.left, maxLeft)),
      width: menuWidth,
    });
  }

  useEffect(() => {
    if (!open) return;
    updateCoords();

    function onOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (
        !containerRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }

    const listeners: Array<[EventTarget, string, EventListenerOrEventListenerObject, AddEventListenerOptions?]> = [
      [window, "resize", updateCoords],
      [window, "scroll", updateCoords, { capture: true }],
      [document, "mousedown", onOutside as EventListener],
      [document, "keydown", onKey as EventListener],
    ];
    for (const [t, e, h, o] of listeners) t.addEventListener(e, h, o);
    return () => {
      for (const [t, e, h, o] of listeners) t.removeEventListener(e, h, o);
    };

  }, [open]);

  if (!crops.length) return null;

  const items = crops.map((c) => ({
    code: String(c.code),
    name: String(c.name),
    counts: `${String(c.validated)}/${String(c.issues)}`,
    unsupported: c.ai_supported === false,
  }));
  const selected = items.find((c) => c.code === value);

  function selectCrop(code?: string) {
    setOpen(false);
    if (onSelect) {
      onSelect(code);
      return;
    }
    const u = new URLSearchParams();
    const all = { ...currentQuery, culture: code, page: undefined };
    for (const [k, v] of Object.entries(all)) {
      if (v) u.set(k, String(v));
    }
    router.push(`/connaissances${u.size ? `?${u}` : ""}`, { scroll: false });
  }

  return (
    <div
      ref={containerRef}
      className={cn("relative flex flex-wrap items-center gap-2", className)}
    >
      <div className="relative min-w-[200px] flex-1 sm:w-64 sm:flex-none">
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label="Filtrer par culture"
          className="flex h-9 w-full min-w-0 items-center gap-2 rounded-xl bg-canvas px-2.5 text-left shadow-card transition-all focus:outline-none focus:ring-2 focus:ring-forest/50"
        >
          <CropIcon code={selected?.code ?? ""} name={selected?.name} size={24} />
          <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink">
            {selected ? selected.name : `Cultures (${items.length})`}
          </span>
          {selected ? (
            <span className="tabular shrink-0 font-mono text-[11.5px] font-semibold text-forest">
              {selected.counts}
            </span>
          ) : null}

          <ChevronDown
            className={cn(
              "size-3.5 shrink-0 text-muted transition-transform",
              open && "rotate-180",
            )}
            aria-hidden
          />
        </button>

        {open ? (
          <ul
            ref={menuRef}
            role="listbox"
            aria-label="Cultures"
            className="absolute left-0 top-full z-50 mt-1.5 max-h-72 w-72 max-w-[calc(100vw-24px)] overflow-y-auto rounded-xl bg-canvas p-1.5 shadow-pop"
          >
            <li>
              <button
                type="button"
                role="option"
                aria-selected={!selected}
                onClick={() => selectCrop(undefined)}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13.5px] transition-colors",
                  !selected
                    ? "bg-deep font-semibold text-white"
                    : "font-medium text-ink hover:bg-surface",
                )}
              >
                <CropIcon
                  code=""
                  size={28}
                  className={
                    !selected ? "bg-white/15 text-gold" : undefined
                  }
                />
                <span className="min-w-0 flex-1 truncate">
                  Toutes les cultures ({crops.length})
                </span>
                {!selected ? (
                  <Check
                    className="size-4 shrink-0 text-gold"
                    aria-hidden
                  />
                ) : null}
              </button>
            </li>
            {crops.map((c) => {
              const code = String(c.code);
              const active = value === code;
              return (
                <li key={code}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => selectCrop(active ? undefined : code)}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13.5px] transition-colors",
                      active
                        ? "bg-deep font-semibold text-white"
                        : "font-medium text-ink hover:bg-surface",
                    )}
                  >
                    <CropIcon
                      code={code}
                      name={String(c.name)}
                      size={28}
                      className={
                        active ? "ring-2 ring-white/80" : undefined
                      }
                    />
                    <span className="min-w-0 flex-1 truncate">
                      {String(c.name)}
                    </span>
                    <span
                      className={cn(
                        "tabular shrink-0 font-mono text-[12px]",
                        active ? "text-gold" : "text-muted",
                      )}
                    >
                      {String(c.validated)}/{String(c.issues)}
                    </span>
                    {c.ai_supported === false ? (
                      <span
                        className={cn(
                          "shrink-0 text-[11px] font-medium",
                          active ? "text-white/75" : "text-muted",
                        )}
                      >
                        hors IA
                      </span>
                    ) : null}
                    {active ? (
                      <Check
                        className="size-4 shrink-0 text-gold"
                        aria-hidden
                      />
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
          ) : null}
      </div>

      {selected ? (
        <button
          type="button"
          onClick={() => selectCrop(undefined)}
          aria-label="Réinitialiser la culture"
          className="inline-flex h-9 items-center gap-1 rounded-xl px-2 text-[12px] font-medium text-muted transition-colors hover:bg-surface hover:text-ink"
        >
          <X className="size-3.5" aria-hidden />
          <span className="hidden sm:inline">Réinitialiser</span>
        </button>
      ) : null}
    </div>
  );
}
