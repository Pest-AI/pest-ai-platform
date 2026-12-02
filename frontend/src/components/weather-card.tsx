import { CloudRain } from "lucide-react";

import { Card } from "@/components/ui/card";
import type { components } from "@/lib/api/schema";
import {
  type WeatherDay,
  dayLabel,
  deg,
  mm,
  rainHeights,
  summaryLine,
} from "@/lib/weather";

type ParcelWeather = components["schemas"]["ParcelWeather"];

function RainBars({ days }: { days: WeatherDay[] }) {
  const heights = rainHeights(days);
  return (
    <div
      className="mt-3"
      role="img"
      aria-label="Pluie par jour, 14 derniers jours connus"
    >
      <div className="flex h-20 items-end gap-0.5 border-b border-line">
        {days.map((d, i) => (
          <div
            key={d.day}
            className="group relative flex h-full flex-1 items-end"
          >
            <div
              className="w-full rounded-t-[4px] bg-[#2f6f9f]"
              style={{ height: `${heights[i]}%`, minHeight: d.rain_mm ? 3 : 0 }}
            />
            <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded-md bg-ink px-2 py-1 text-[11.5px] whitespace-nowrap text-white group-hover:block">
              {dayLabel(d.day).weekday} {dayLabel(d.day).day} : {mm(d.rain_mm)}{" "}
              · {deg(d.tmax_c)} / {deg(d.tmin_c)}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-0.5 text-center text-[10.5px] text-muted">
        {days.map((d, i) => (
          <span key={d.day} className="flex-1">
            {i % 2 === 0 || days.length <= 7 ? dayLabel(d.day).day : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Météo de la parcelle : 14 derniers jours connus (NASA POWER) et prévisions (Open-Meteo). */
export function WeatherCard({ weather }: { weather: ParcelWeather }) {
  const line = summaryLine(weather.summary);
  return (
    <Card className="rounded-2xl p-5">
      <h2 className="flex items-center gap-2 text-[16px] font-semibold">
        <CloudRain className="size-4 text-leaf" aria-hidden />
        Météo
      </h2>
      {weather.current ? (
        <p className="mt-2 flex flex-wrap items-baseline gap-x-3 text-[13.5px]">
          <span className="tabular font-mono text-[24px] font-semibold">
            {weather.current.temperature_c == null
              ? "—"
              : `${Math.round(weather.current.temperature_c)} °C`}
          </span>
          <span>{weather.current.label}</span>
          <span className="text-muted">
            {weather.current.stale ? "dernière mesure" : "mesure"} de{" "}
            {new Date(weather.current.observed_at).toLocaleTimeString("fr-FR", {
              hour: "2-digit",
              minute: "2-digit",
              timeZone: "Africa/Dakar",
            })}
          </span>
        </p>
      ) : null}
      {!weather.available ? (
        <p className="mt-3 rounded-xl bg-surface px-4 py-4 text-center text-[13px] text-muted">
          La parcelle n&apos;a pas encore de position : la météo
          s&apos;affichera après le relevé du contour.
        </p>
      ) : weather.observed.length === 0 ? (
        <p className="mt-3 rounded-xl bg-surface px-4 py-4 text-center text-[13px] text-muted">
          {weather.unavailable
            ? "Service météo injoignable pour l'instant : nouvel essai automatique dans 30 minutes."
            : "Pas encore de données météo pour cette maille."}
        </p>
      ) : (
        <>
          <p className="mt-2 text-[13.5px]">
            <span className="text-muted">
              Du {dayLabel(weather.observed[0]!.day).day} au{" "}
              {dayLabel(weather.observed.at(-1)!.day).day} :{" "}
            </span>
            <span className="font-semibold">{line}</span>
          </p>
          <RainBars days={weather.observed} />
          {weather.summary.last_rain ? (
            <p className="mt-2 text-[12.5px] text-muted">
              Dernière pluie (au moins 1 mm) : le{" "}
              {new Date(weather.summary.last_rain).toLocaleDateString("fr-FR")}
            </p>
          ) : null}
        </>
      )}
      {weather.forecast.length ? (
        <div className="mt-4">
          <h3 className="text-[13.5px] font-semibold">Prévisions</h3>
          <ul className="mt-2 grid grid-cols-7 gap-1 text-center text-[12px]">
            {weather.forecast.map((d) => (
              <li key={d.day} className="rounded-lg bg-surface px-1 py-2">
                <span className="block text-muted">
                  {dayLabel(d.day).weekday}
                </span>
                <span className="mt-0.5 block font-semibold">
                  {d.rain_mm ? mm(d.rain_mm) : "0"}
                </span>
                {d.rain_chance_pct !== null ? (
                  <span className="block text-muted">
                    {d.rain_chance_pct} %
                  </span>
                ) : null}
                <span className="block">{deg(d.tmax_c)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : weather.available && !weather.forecast_enabled ? (
        <p className="mt-3 text-[12.5px] text-muted">
          Prévisions : actives dès l&apos;abonnement Open-Meteo.
        </p>
      ) : null}
      <p className="mt-3 text-[11.5px] text-muted">
        {weather.sources.join(" · ")}. Données observées à l&apos;échelle
        d&apos;environ 50 km, avec 2 à 3 jours de décalage : une tendance, pas
        une mesure au champ.
      </p>
    </Card>
  );
}
