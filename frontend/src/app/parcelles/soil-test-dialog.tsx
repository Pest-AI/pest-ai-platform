"use client";

import { FlaskConical } from "lucide-react";
import { useActionState, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";

import { type SiteState, recordSoilTest } from "./actions";

const SELECT =
  "h-10 w-full rounded-lg border border-field bg-canvas px-3 text-[14px] text-ink focus:border-brand-800 focus:outline-none focus:ring-3 focus:ring-gold/35";

export type SoilParameter = {
  code: string;
  label: string;
  unit: string;
  usual_min: string;
  usual_max: string;
  kit: boolean;
};

/** Lot 46 : saisir une mesure du sol (pH, salinité, NPK…) ; le bilan de sol se met à jour. */
export function SoilTestDialog({
  parcelId,
  parameters,
  methods,
}: {
  parcelId: string;
  parameters: SoilParameter[];
  methods: { value: string; label: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<SiteState, FormData>(
    async (prev, form) => {
      const result = await recordSoilTest(prev, form);
      if (result.status === "done") setOpen(false);
      return result;
    },
    { status: "idle" },
  );
  const ordered = [...parameters].sort((a, b) => Number(b.kit) - Number(a.kit));
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <FlaskConical aria-hidden />
        Saisir une mesure
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Mesure du sol"
        description="Remplissez les valeurs mesurées ; les autres restent vides. Le bilan de sol et ses recommandations se mettent à jour."
      >
        <form action={action}>
          <input type="hidden" name="parcel_id" value={parcelId} />
          <div className="max-h-[65vh] space-y-5 overflow-y-auto px-6 py-5">
            {state.status === "error" ? <Alert>{state.message}</Alert> : null}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="soil-method">Méthode</Label>
                <select id="soil-method" name="method" defaultValue="field_kit" className={SELECT}>
                  {methods.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="soil-date">Date de la mesure</Label>
                <Input id="soil-date" name="measured_on" type="date" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="soil-depth">Profondeur (cm)</Label>
                <Input id="soil-depth" name="depth_cm" inputMode="numeric" placeholder="ex. 20" />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="soil-device">Appareil ou laboratoire</Label>
              <Input id="soil-device" name="device_model" placeholder="ex. kit NPK 7 en 1" />
            </div>
            <fieldset className="grid gap-3 sm:grid-cols-2">
              <legend className="mb-1 text-[13px] font-semibold text-muted">Valeurs</legend>
              {ordered.map((p) => (
                <div key={p.code} className="space-y-1">
                  <Label htmlFor={`soil-${p.code}`}>
                    {p.label}
                    {p.unit ? <span className="font-normal text-muted"> ({p.unit})</span> : null}
                  </Label>
                  <Input
                    id={`soil-${p.code}`}
                    name={`v_${p.code}`}
                    inputMode="decimal"
                    placeholder={`habituel : ${p.usual_min} à ${p.usual_max}`}
                  />
                </div>
              ))}
            </fieldset>
          </div>
          <div className="flex justify-end gap-2 border-t border-line bg-surface px-6 py-4">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Enregistrement…" : "Enregistrer"}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
