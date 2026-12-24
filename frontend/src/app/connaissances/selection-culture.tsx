"use client";

import { Check, ChevronDown, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";

const CROP_ICONS: Record<string, string> = {
  mais: "🌽",
  oignon: "🧅",
  piment: "🌶️",
  riz: "🌾",
  sorgho: "🌿",
  tomate: "🍅",
};

const FALLBACK_CROP_ICON = "🌱";

function normalizeKey(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim();
}

function getCropIcon(code: string, name: string, apiIcon?: string | null): string {
  if (apiIcon) return apiIcon;
  return (
    CROP_ICONS[normalizeKey(code)] ??
    CROP_ICONS[normalizeKey(name)] ??
    FALLBACK_CROP_ICON
  );
}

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
}: {
  crops: CropOption[];
  value: string;
  /** Paramètres actuels (q, zone, type, statut, mes) pour ne pas les perdre au changement de culture */
  currentQuery: Record<string, string | undefined>;
  className?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number } | null>(null);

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

    window.addEventListener("resize", updateCoords);
    window.addEventListener("scroll", updateCoords, true);
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", updateCoords);
      window.removeEventListener("scroll", updateCoords, true);
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!crops.length) return null;

  const selected = crops.find((c) => String(c.code) === value);
  const activeIcon = selected
    ? getCropIcon(String(selected.code), String(selected.name), selected.icon)
    : FALLBACK_CROP_ICON;

  function selectCrop(code?: string) {
    setOpen(false);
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
          <span
            className="grid size-6 shrink-0 place-items-center rounded-full bg-forest/10 text-[13px] leading-none"
            aria-hidden
          >
            {activeIcon}
          </span>

          <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink">
            {selected ? String(selected.name) : `Cultures (${crops.length})`}
          </span>

          {selected ? (
            <span className="tabular shrink-0 font-mono text-[11.5px] font-semibold text-forest">
              {String(selected.validated)}/{String(selected.issues)}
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

        {open && coords && typeof document !== "undefined"
          ? createPortal(
              <ul
                ref={menuRef}
                role="listbox"
                aria-label="Cultures"
                style={{ top: coords.top, left: coords.left, width: coords.width }}
                className="fixed z-50 max-h-72 overflow-y-auto rounded-xl bg-canvas p-1.5 shadow-pop"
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
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-forest/10 text-[14px]">
                      {FALLBACK_CROP_ICON}
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      Toutes les cultures ({crops.length})
                    </span>
                    {!selected ? (
                      <Check className="size-4 shrink-0 text-gold" aria-hidden />
                    ) : null}
                  </button>
                </li>

                {crops.map((c) => {
                  const code = String(c.code);
                  const active = value === code;
                  const icon = getCropIcon(code, String(c.name), c.icon);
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
                        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-forest/10 text-[15px]">
                          {icon}
                        </span>
                        <span className="min-w-0 flex-1 truncate">{String(c.name)}</span>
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
                          <Check className="size-4 shrink-0 text-gold" aria-hidden />
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>,
              document.body,
            )
          : null}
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