"use client";

import { useRouter } from "next/navigation";

/** Lot 43A : choix du programme quand l'organisation en porte plusieurs. */
export function ProgramPicker({
  programs,
  current,
  base,
}: {
  programs: { id: string; name: string; status: string }[];
  current: string;
  base: string;
}) {
  const router = useRouter();
  return (
    <label className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-700 px-3 text-[14px] font-bold text-white">
      <span className="sr-only">Programme</span>
      <select
        value={current}
        onChange={(e) => router.push(`${base}?programme=${e.target.value}`)}
        className="max-w-[260px] cursor-pointer truncate bg-transparent font-bold text-white focus:outline-none [&>option]:text-ink"
      >
        {programs.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
            {p.status === "closed" ? " (clôturé)" : ""}
          </option>
        ))}
      </select>
    </label>
  );
}
