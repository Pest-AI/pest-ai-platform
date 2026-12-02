import { AlertTriangle, CloudSun, Droplets, Wind } from "lucide-react-native";
import { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useFocusEffect } from "expo-router";

import { T } from "@/components/ui";
import type { components } from "@/lib/schema";
import { api } from "@/lib/client";
import { cachedGet } from "@/lib/offline-cache";
import { colors, radius, shadow } from "@/theme";

type MyWeather = components["schemas"]["MyWeather"];

const deg = (v: number | null | undefined) =>
  v == null ? "—" : `${Math.round(v)}°`;
const hour = (iso: string) =>
  new Date(iso).toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });

/**
 * Météo du moment sur l'accueil du producteur (lot 8) : température du lieu de ses cultures
 * (Open-Meteo, mise à jour toutes les 15 minutes au plus), journée annoncée et alertes.
 * Lisible sans réseau (dernière copie gardée sur le téléphone, avec son heure).
 */
export function WeatherNow({ workspace }: { workspace: string }) {
  const [data, setData] = useState<MyWeather | null>(null);
  const [offline, setOffline] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void cachedGet<MyWeather>(api, "/api/v1/me/weather/", { workspace })
        .then((r) => {
          setData(r.data);
          setOffline(r.offline);
        })
        .catch(() => undefined);
    }, [workspace]),
  );

  if (!data || (!data.places.length && !data.alerts.length)) return null;

  return (
    <View style={{ gap: 10 }}>
      {data.alerts.map((a) => (
        <View
          key={`${a.kind}-${a.title}`}
          style={[
            styles.alert,
            a.urgent && {
              backgroundColor: colors.dangerBg,
              borderColor: colors.danger,
            },
          ]}
          accessibilityRole="alert"
        >
          <AlertTriangle
            size={20}
            color={a.urgent ? colors.danger : colors.warning}
          />
          <View style={{ flex: 1, gap: 2 }}>
            <T
              style={{
                fontWeight: "700",
                color: a.urgent ? colors.danger : colors.warning,
              }}
            >
              {a.title}
            </T>
            <T style={{ fontSize: 14, lineHeight: 20 }}>{a.text}</T>
          </View>
        </View>
      ))}
      {data.places.map((p) => {
        const c = p.current;
        return (
          <View
            key={p.place}
            style={styles.card}
            accessibilityLabel={`Météo à ${p.place}`}
          >
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 14 }}
            >
              <CloudSun size={40} color={colors.gold} />
              <View style={{ flex: 1 }}>
                <T style={{ color: colors.muted, fontSize: 13 }}>{p.place}</T>
                {c ? (
                  <T
                    style={{ fontSize: 34, fontWeight: "700", lineHeight: 40 }}
                  >
                    {deg(c.temperature_c)}
                  </T>
                ) : p.today ? (
                  <T style={{ fontSize: 22, fontWeight: "700" }}>
                    {deg(p.today.tmin_c)} / {deg(p.today.tmax_c)}
                  </T>
                ) : (
                  <T style={{ color: colors.muted }}>
                    Météo pas encore disponible.
                  </T>
                )}
                {c?.label ? <T style={{ fontSize: 14 }}>{c.label}</T> : null}
              </View>
              {p.today && c ? (
                <View style={{ alignItems: "flex-end" }}>
                  <T style={{ fontSize: 13, color: colors.muted }}>
                    Aujourd&apos;hui
                  </T>
                  <T style={{ fontWeight: "700" }}>
                    {deg(p.today.tmin_c)} / {deg(p.today.tmax_c)}
                  </T>
                </View>
              ) : null}
            </View>
            <View style={styles.row}>
              {c?.feels_like_c != null ? (
                <T style={styles.small}>Ressenti {deg(c.feels_like_c)}</T>
              ) : null}
              {c?.wind_kmh != null ? (
                <View style={styles.inline}>
                  <Wind size={14} color={colors.muted} />
                  <T style={styles.small}>{Math.round(c.wind_kmh)} km/h</T>
                </View>
              ) : null}
              {p.today?.rain_chance_pct != null ? (
                <View style={styles.inline}>
                  <Droplets size={14} color={colors.muted} />
                  <T style={styles.small}>Pluie {p.today.rain_chance_pct} %</T>
                </View>
              ) : null}
            </View>
            {c ? (
              <T style={[styles.small, { fontSize: 12 }]}>
                {offline || c.stale
                  ? "Dernière mesure connue : "
                  : "Mesure de "}
                {hour(c.observed_at)}
                {data.sources.length ? ` · ${data.sources.join(" · ")}` : ""}
              </T>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.canvas,
    borderRadius: radius.xl,
    padding: 16,
    gap: 10,
    ...shadow.card,
  },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  inline: { flexDirection: "row", alignItems: "center", gap: 4 },
  small: { color: colors.muted, fontSize: 13 },
  alert: {
    flexDirection: "row",
    gap: 10,
    alignItems: "flex-start",
    padding: 14,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.gold,
    backgroundColor: colors.warningBg,
  },
});
