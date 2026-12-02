import { CloudRain } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

import { T } from "@/components/ui";
import type { components } from "@/lib/schema";
import { dayLabel, deg, mm, rainHeights, summaryLine } from "@/lib/weather";
import { colors, radius } from "@/theme";

export type ParcelWeather = components["schemas"]["ParcelWeather"];

/** Météo de la parcelle (copie gardée sur le téléphone : lisible sans réseau). */
export function WeatherCard({
  weather,
  offline,
}: {
  weather: ParcelWeather;
  offline: boolean;
}) {
  const heights = rainHeights(weather.observed);
  const line = summaryLine(weather.summary);
  return (
    <View style={styles.card}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <CloudRain size={18} color={colors.forest} />
        <T style={{ fontSize: 16, fontWeight: "700", flex: 1 }}>Météo</T>
      </View>
      {!weather.available ? (
        <T style={styles.muted}>
          La météo s&apos;affichera après le relevé du contour.
        </T>
      ) : weather.observed.length === 0 ? (
        <T style={styles.muted}>
          {weather.unavailable
            ? "Service météo injoignable pour l'instant."
            : "Pas encore de données météo."}
        </T>
      ) : (
        <>
          <T style={{ marginTop: 6, lineHeight: 20 }}>
            <T style={{ color: colors.muted }}>
              {weather.observed.length} derniers jours connus :{" "}
            </T>
            <T style={{ fontWeight: "700" }}>{line}</T>
          </T>
          <View
            style={styles.bars}
            accessible
            accessibilityLabel={`Pluie par jour : ${weather.observed.map((d) => mm(d.rain_mm)).join(", ")}`}
          >
            {weather.observed.map((d, i) => (
              <View
                key={d.day}
                style={{ flex: 1, justifyContent: "flex-end", height: "100%" }}
              >
                <View style={[styles.bar, { height: `${heights[i] ?? 0}%` }]} />
              </View>
            ))}
          </View>
          <View style={{ flexDirection: "row", gap: 2, marginTop: 2 }}>
            {weather.observed.map((d, i) => (
              <T key={d.day} style={styles.tick}>
                {i % 2 === 0 ? dayLabel(d.day).day : ""}
              </T>
            ))}
          </View>
        </>
      )}
      {weather.forecast.length ? (
        <View style={{ flexDirection: "row", gap: 4, marginTop: 10 }}>
          {weather.forecast.map((d) => (
            <View key={d.day} style={styles.day}>
              <T style={{ fontSize: 11.5, color: colors.muted }}>
                {dayLabel(d.day).weekday}
              </T>
              <T style={{ fontSize: 12.5, fontWeight: "700" }}>
                {d.rain_mm ? mm(d.rain_mm) : "0"}
              </T>
              <T style={{ fontSize: 11.5 }}>{deg(d.tmax_c)}</T>
            </View>
          ))}
        </View>
      ) : null}
      <T style={[styles.muted, { fontSize: 11.5 }]}>
        {weather.sources.join(" · ")}
        {" · tendance à l'échelle d'environ 50 km"}
        {offline ? " · copie gardée sur le téléphone" : ""}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.canvas,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
  },
  muted: { marginTop: 6, color: colors.muted, fontSize: 13 },
  bars: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 2,
    height: 64,
    marginTop: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  bar: {
    backgroundColor: "#2f6f9f",
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  tick: { flex: 1, textAlign: "center", fontSize: 10.5, color: colors.muted },
  day: {
    flex: 1,
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: 10,
    paddingVertical: 6,
  },
});
