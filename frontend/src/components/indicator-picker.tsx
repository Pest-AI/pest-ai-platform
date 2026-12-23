"use client";

import { Badge } from "@/components/ui/badge";
import {
  type CatalogueIndicator,
  CROP_INDICATORS,
  itemKey,
  LEVELS,
} from "@/lib/monitoring";
import { cn } from "@/lib/utils";

type Crop = { code: string; name_fr: string };

/**
 * Lot 43B : choix des indicateurs du cadre de résultats, par niveau. Le rendement se choisit
 * culture par culture ; la production, pour toutes les cultures ou par culture.
 * Chaque choix est envoyé dans un champ caché « indicator » (« code » ou « code:culture »).
 */
export function IndicatorPicker({
  catalogue,
  crops,
  chosen,
  onChange,
}: {
  catalogue: CatalogueIndicator[];
  crops: Crop[];
  chosen: string[];
  onChange: (next: string[]) => void;
}) {
  const toggle = (key: string, on: boolean) =>
    onChange(on ? [...chosen, key] : chosen.filter((k) => k !== key));

  return (
    <div className="space-y-5">
      {chosen.map((key) => (
        <input key={key} type="hidden" name="indicator" value={key} />
      ))}
      {LEVELS.map((level) => {
        const rows = catalogue.filter((i) => i.level === level.key);
        if (!rows.length) return null;
        return (
          <fieldset key={level.key}>
            <legend className="text-[13px] font-bold text-muted">
              {level.label}
            </legend>
            <div className="mt-2 divide-y divide-line rounded-2xl border border-line">
              {rows.map((i) => {
                const byCrop = CROP_INDICATORS.includes(i.code);
                const waiting = i.method_status === "to_validate";
                return (
                  <div key={i.code} className="px-4 py-3">
                    <div className="flex flex-wrap items-start gap-3">
                      {!i.needs_crop ? (
                        <input
                          type="checkbox"
                          aria-label={i.name}
                          checked={chosen.includes(i.code)}
                          onChange={(e) => toggle(i.code, e.target.checked)}
                          className="mt-1 size-4 accent-forest"
                        />
                      ) : (
                        <span className="mt-1 size-4" aria-hidden />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 text-[14px] font-semibold">
                          {i.name}
                          <span className="font-normal text-muted">
                            ({i.unit})
                          </span>
                          {i.kind === "declared" ? (
                            <Badge tone="info">Déclaré par l&apos;ONG</Badge>
                          ) : waiting ? (
                            <Badge tone="warning">Méthode à valider</Badge>
                          ) : (
                            <Badge tone="brand">Calculé</Badge>
                          )}
                        </p>
                        <p className="mt-0.5 text-[13px] text-muted">
                          {i.method}
                        </p>
                        {byCrop && crops.length ? (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            <span className="py-1 text-[12.5px] text-muted">
                              {i.needs_crop ? "Pour :" : "Ou par culture :"}
                            </span>
                            {crops.map((c) => {
                              const key = itemKey(i.code, c.code);
                              const on = chosen.includes(key);
                              return (
                                <label
                                  key={c.code}
                                  className={cn(
                                    "cursor-pointer rounded-full border px-3 py-1 text-[12.5px] font-semibold",
                                    on
                                      ? "border-forest bg-brand-50 text-forest"
                                      : "border-line-strong text-ink hover:bg-surface",
                                  )}
                                >
                                  <input
                                    type="checkbox"
                                    className="sr-only"
                                    checked={on}
                                    onChange={(e) =>
                                      toggle(key, e.target.checked)
                                    }
                                  />
                                  {c.name_fr}
                                </label>
                              );
                            })}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
