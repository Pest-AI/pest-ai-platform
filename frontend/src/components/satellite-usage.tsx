import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cloud,
  Layers,
  RefreshCw,
} from "lucide-react";

import { Card } from "@/components/ui/card";
import type { components } from "@/lib/api/schema";
import { cn } from "@/lib/utils";
import { shortDate } from "@/lib/vegetation";

type PlatformSatellite = components["schemas"]["PlatformSatellite"];

const RUN_STATUS: Record<string, { label: string; tone: string }> = {
  done: { label: "Réussie", tone: "text-success" },
  paused_quota: { label: "Arrêtée : quota", tone: "text-warning" },
  disabled: { label: "Service non configuré", tone: "text-muted" },
  failed: { label: "Échec", tone: "text-danger" },
  running: { label: "En cours", tone: "text-muted" },
};

const PROVIDER_STATE: Record<string, { label: string; tone: string }> = {
  active: { label: "Actif", tone: "bg-leaf text-white" },
  ready: { label: "Prêt", tone: "bg-brand-50 text-forest" },
  not_configured: { label: "Non configuré", tone: "bg-subtle text-muted" },
};

const n = (v: number) =>
  v.toLocaleString("fr-FR", { maximumFractionDigits: 0 });

/** Lot 44B, console « Consommation et coûts » : quota Copernicus et état des calculs. */
export function SatelliteUsage({ data }: { data: PlatformSatellite }) {
  const maxDay = Math.max(1, ...data.daily.map((d) => d.requests));
  const last = data.last_scheduled;
  const status = last
    ? (RUN_STATUS[last.status] ?? { label: last.status, tone: "text-muted" })
    : null;
  const used = Math.min(100, data.used_pct);
  const projected = Math.min(100, Math.max(used, data.projected_pct));
  return (
    <Card className="mt-4 rounded-2xl p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[16px] font-semibold">
          <Layers className="size-4 text-leaf" aria-hidden />
          Satellite (Copernicus)
        </h2>
        <p className="text-[12.5px] text-muted">
          Mois en cours · quota remis à zéro le 1er du mois
        </p>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          [
            "Requêtes du mois",
            n(data.requests),
            `sur ${n(data.requests_limit)} gratuites`,
          ],
          [
            "Unités de traitement",
            n(data.processing_units),
            `sur ${n(data.units_limit)} · estimation`,
          ],
          [
            "Parcelles suivies",
            n(data.tracked),
            "avec un cycle de culture en cours",
          ],
          ["Coût du mois", "0 $", "offre gratuite Copernicus"],
        ].map(([label, value, hint]) => (
          <div key={label} className="rounded-xl bg-surface px-4 py-3">
            <dt className="text-[12.5px] text-muted">{label}</dt>
            <dd className="tabular mt-0.5 font-mono text-[22px] font-semibold">
              {value}
            </dd>
            <p className="text-[12px] text-muted">{hint}</p>
          </div>
        ))}
      </dl>

      <div className="mt-5">
        <div className="flex items-baseline justify-between gap-2 text-[13px]">
          <span className="font-semibold">Quota mensuel</span>
          <span className="tabular font-mono text-muted">
            {data.used_pct.toLocaleString("fr-FR")} % consommé ·{" "}
            {data.projected_pct.toLocaleString("fr-FR")} % prévu en fin de mois
          </span>
        </div>
        <div
          className="relative mt-2 h-3 overflow-hidden rounded-full bg-subtle"
          role="img"
          aria-label={`Quota consommé à ${data.used_pct} %, ${data.projected_pct} % prévu en fin de mois`}
        >
          <span
            className="absolute inset-y-0 left-0 bg-brand-200"
            style={{ width: `${projected}%` }}
          />
          <span
            className={cn(
              "absolute inset-y-0 left-0",
              data.paused ? "bg-danger" : data.alerted ? "bg-gold" : "bg-leaf",
            )}
            style={{ width: `${used}%` }}
          />
        </div>
        <div className="relative mt-1 h-4 text-[11.5px] font-semibold">
          <span
            className="absolute -translate-x-full pr-1 text-warning"
            style={{ left: `${data.alert_pct}%` }}
          >
            {data.alert_pct} % · alerte
          </span>
          <span
            className="absolute -translate-x-full pr-1 text-danger"
            style={{ left: `${data.stop_pct}%` }}
          >
            {data.stop_pct} % · arrêt
          </span>
        </div>
        <p className="mt-2 text-[12.5px] text-muted">
          À {data.alert_pct} %, PEST AI est alerté. À {data.stop_pct} %, les
          nouveaux calculs s&apos;arrêtent jusqu&apos;au 1er du mois ; les
          fiches gardent la dernière image.
          {data.paused ? " Calculs arrêtés ce mois-ci." : ""}
        </p>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div>
          <p className="text-[13px] font-semibold">Requêtes par jour</p>
          {data.daily.length ? (
            <>
              <div
                className="mt-2 flex h-24 items-end gap-1 border-b border-line"
                role="img"
                aria-label="Requêtes au service satellite par jour"
              >
                {data.daily.map((d) => (
                  <div
                    key={d.day}
                    className="group relative flex h-full flex-1 items-end"
                  >
                    <div
                      className="w-full rounded-t-[4px] bg-leaf"
                      style={{
                        height: `${(d.requests / maxDay) * 100}%`,
                        minHeight: 3,
                      }}
                    />
                    <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded-md bg-ink px-2 py-1 text-[11.5px] whitespace-nowrap text-white group-hover:block">
                      {shortDate(d.day)} : {n(d.requests)} requête
                      {d.requests > 1 ? "s" : ""}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-1 flex justify-between text-[11.5px] text-muted">
                <span>{shortDate(data.daily[0]?.day ?? "")}</span>
                <span>{shortDate(data.daily.at(-1)?.day ?? "")}</span>
              </div>
            </>
          ) : (
            <p className="mt-2 text-[13px] text-muted">
              Aucun calcul ce mois-ci.
            </p>
          )}
        </div>
        <div>
          <p className="text-[13px] font-semibold">État des calculs</p>
          <ul className="mt-2 space-y-2 text-[13px]">
            <li className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="size-4 text-leaf" aria-hidden />
                Dernière tâche du matin
              </span>
              <span className={cn("font-semibold", status?.tone)}>
                {status ? status.label : "Pas encore lancée"}
              </span>
            </li>
            {last ? (
              <li className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2">
                  <RefreshCw className="size-4 text-leaf" aria-hidden />
                  Nouvelles observations
                </span>
                <span className="tabular font-mono font-semibold">
                  {n(last.observations_created)} · {n(last.targets)} parcelles
                </span>
              </li>
            ) : null}
            <li className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2">
                <Cloud className="size-4 text-leaf" aria-hidden />
                Images trop nuageuses
              </span>
              <span className="tabular font-mono font-semibold">
                {n(data.cloudy)}
              </span>
            </li>
            <li className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2">
                <Clock className="size-4 text-leaf" aria-hidden />
                Rattrapages à l&apos;ouverture
              </span>
              <span className="tabular font-mono font-semibold">
                {n(data.on_open_runs)}
              </span>
            </li>
            <li className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2">
                <AlertTriangle className="size-4 text-leaf" aria-hidden />
                Erreurs
              </span>
              <span
                className={cn(
                  "tabular font-mono font-semibold",
                  data.errors ? "text-danger" : "",
                )}
              >
                {n(data.errors)}
              </span>
            </li>
          </ul>
        </div>
      </div>

      <div className="mt-5">
        <p className="text-[13px] font-semibold">Fournisseur d&apos;images</p>
        <ul className="mt-2 grid gap-2 sm:grid-cols-2">
          {data.providers.map((p) => {
            const state = PROVIDER_STATE[p.state] ?? {
              label: p.state,
              tone: "bg-subtle text-muted",
            };
            return (
              <li
                key={p.name}
                className={cn(
                  "rounded-xl border px-4 py-3",
                  p.state === "active"
                    ? "border-leaf bg-brand-50"
                    : "border-line",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-semibold">{p.label}</span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11.5px] font-semibold",
                      state.tone,
                    )}
                  >
                    {state.label}
                  </span>
                </div>
                <p className="mt-0.5 text-[12.5px] text-muted">{p.detail}</p>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-[12px] text-muted">
          Le fournisseur se change par réglage du serveur, sans toucher aux
          écrans. Les clés ne s&apos;affichent jamais ici.
        </p>
      </div>
    </Card>
  );
}
