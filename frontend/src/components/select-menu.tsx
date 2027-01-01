"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useRef, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import { cn } from "@/lib/utils";

export function SelectMenu({
  label,
  name,
  value,
  options,
  action,
  method = "get",
  hidden = {},
  icon,
}: {
  label: string;
  name: string;
  value: string;
  options: [value: string, text: string][];
  action: string;
  method?: "get" | "post";
  hidden?: Record<string, string>;
  icon?: ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const current = options.find(([v]) => v === value);

  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function choose(v: string) {
    if (ref.current) ref.current.open = false;
    const data = new URLSearchParams({...hidden, [name]: v});

    startTransition(async () => {
        if (method === "post"){
            const res = await fetch(action, { method: "POST", body: data});
            if (!res.ok){
                alert("Impossible de charger la selection");
                return;
            }
            startTransition(() => router.refresh());
        }else{
            for (const [key, val] of [...data]) if (!val) data.delete(key);
            startTransition(() => 
                router.push(data.size ? `${action}?${data}` : action, { scroll: false}),
            );
        }
    });
  }

  useEffect(() => {
    function onPointerDown(e: PointerEvent) {
      const menu = ref.current;
      if (menu && !menu.contains(e.target as Node)) menu.open = false;
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && ref.current) ref.current.open = false;
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    <details ref={ref} className="group relative w-fit max-w-full">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl bg-canvas px-3 py-2 text-[13.5px] text-ink shadow-card [&::-webkit-details-marker]:hidden">
        {icon ? <span className="shrink-0 text-forest">{icon}</span> : null}
        <span className="shrink-0 text-muted">{label} /</span>
        <span className="max-w-44 truncate font-bold" aria-live="polite">
          {pending ? "chargement..." : (current?.[1] ?? "Choisir")}
        </span>
        <ChevronDown
          className="size-4 shrink-0 text-muted group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="absolute right-0 z-20 mt-2 max-h-72 w-60 overflow-y-auto rounded-2xl border border-line bg-canvas p-1.5 shadow-pop">
        {options.map(([v, text]) => (
            <button
                key={v}
                type="submit"
                disabled={pending}
                onClick={() => choose(v)}
                name={name}
                value={v}
                className={cn(
                "flex w-full items-center justify-between gap-2 rounded-xl px-3 py-1 mb-1 text-left text-[13.5px]",
                v === value
                    ? "bg-brand-50 font-bold text-forest"
                    : "text-ink hover:bg-surface",
                )}
            >
                {text}
                {v === value ? (
                <Check className="size-4 shrink-0" aria-hidden />
                ) : null}
            </button>
        ))}
      </div>
    </details>
  );
}