"use client";

import { Search } from "lucide-react";
import { useState } from "react";

/**
 * Zone agroécologique puis communes de cette zone (lot 24B, étape Identité). Les communes se
 * filtrent dès que la zone change ; l'API refuse aussi une commune hors zone.
 */
export function ZoneCommunes({
  zones,
  communes,
  zone: initialZone,
  selected: initialSelected,
}: {
  zones: { code: string; name: string }[];
  communes: {
    code: string;
    name: string;
    department: string;
    zone: string | null;
  }[];
  zone: string;
  selected: string[];
}) {
  const [zone, setZone] = useState(initialZone);
  const [selected, setSelected] = useState<string[]>(initialSelected);
  const [q, setQ] = useState("");
  const inZone = communes.filter((c) => c.zone === zone);
  const term = q.trim().toLowerCase();
  const shown = inZone.filter(
    (c) =>
      !term ||
      c.name.toLowerCase().includes(term) ||
      c.department.toLowerCase().includes(term),
  );
  const toggle = (code: string) =>
    setSelected((s) =>
      s.includes(code) ? s.filter((c) => c !== code) : [...s, code],
    );

  return (
    <div className="space-y-4 sm:col-span-2">
      <fieldset>
        <legend className="text-[13px] font-semibold">
          Zone agroécologique
        </legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {zones.map((z) => (
            <label
              key={z.code}
              className="cursor-pointer rounded-full border border-line-strong px-4 py-2 text-[14px] font-semibold has-checked:border-forest has-checked:bg-forest has-checked:text-white"
            >
              <input
                type="radio"
                name="agro_zone"
                value={z.code}
                checked={zone === z.code}
                onChange={() => {
                  setZone(z.code);
                  setSelected([]);
                }}
                className="sr-only"
              />
              {z.name}
            </label>
          ))}
        </div>
      </fieldset>
      {zone ? (
        <fieldset>
          <legend className="text-[13px] font-semibold">
            Communes couvertes{" "}
            <span className="font-normal text-muted">
              ({selected.length} choisie{selected.length > 1 ? "s" : ""},
              facultatif)
            </span>
          </legend>
          {inZone.length === 0 ? (
            <p className="mt-2 text-[13px] text-muted">
              Aucune commune n’est encore rattachée à cette zone.
            </p>
          ) : (
            <>
              <label className="relative mt-2 block max-w-sm">
                <span className="sr-only">Filtrer les communes</span>
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
                  aria-hidden
                />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Commune ou département"
                  className="h-10 w-full rounded-xl border border-line-strong bg-canvas pr-3 pl-9 text-[14px] focus:border-brand-600 focus:outline-none"
                />
              </label>
              <div className="mt-2 grid max-h-64 grid-cols-1 gap-1 overflow-y-auto rounded-xl border border-line p-2 sm:grid-cols-2 lg:grid-cols-3">
                {shown.map((c) => (
                  <label
                    key={c.code}
                    className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[14px] hover:bg-surface"
                  >
                    <input
                      type="checkbox"
                      checked={selected.includes(c.code)}
                      onChange={() => toggle(c.code)}
                      className="size-4 accent-forest"
                    />
                    <span>
                      {c.name}{" "}
                      <span className="text-[12px] text-muted">
                        {c.department}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </>
          )}
          {selected.map((code) => (
            <input key={code} type="hidden" name="communes" value={code} />
          ))}
        </fieldset>
      ) : null}
    </div>
  );
}
