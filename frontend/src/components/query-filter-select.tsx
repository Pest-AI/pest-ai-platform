"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type * as React from "react";

/** Liste déroulante de filtre : met à jour l'URL sans rechargement complet ni requête redondante. */
export function QueryFilterSelect({
  name,
  label,
  value,
  options,
  shallow = false
}: {
  name: string;
  label: string;
  value: string;
  options: [string, string][];
  /** Si true, met à jour l'URL sans déclencher de rendu serveur Next.js (filtrage local). */
  shallow?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const nextValue = e.currentTarget.value;
    const currentValue = searchParams.get(name) ?? "";
    if (nextValue === currentValue) return;

    const params = new URLSearchParams(searchParams.toString());
    if (nextValue) {
      params.set(name, nextValue);
    } else {
      params.delete(name);
    }
    params.delete("page");

    const qs = params.toString();
    const nextUrl = qs ? `${pathname}?${qs}` : pathname;

    if (shallow){
        window.history.replaceState(null, "", nextUrl);
    }else{
        router.push(nextUrl, { scroll: false });
    }
  }

  return (
    <label className="relative inline-flex">
      <span className="sr-only">{label}</span>
      <select
        name={name}
        value={value}
        onChange={handleChange}
        className="h-9 cursor-pointer appearance-none rounded-xl border border-line bg-surface pr-8 pl-3 text-[13px] font-medium text-ink transition-colors hover:border-line-strong focus:border-leaf focus:outline-none"
      >
        {options.map(([v, text]) => (
          <option key={`${name}-${v}`} value={v}>
            {text}
          </option>
        ))}
      </select>
      <svg aria-hidden viewBox="0 0 16 16" className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-muted">
        <path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </label>
  );
}   