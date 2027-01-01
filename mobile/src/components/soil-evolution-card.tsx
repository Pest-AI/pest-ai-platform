import { ArrowDownRight, ArrowUpRight, Check, Equal, TrendingDown, TrendingUp } from "lucide-react-native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { ChipPick } from "@/components/enrolment/kit";
import { CardHead, SheetCard } from "@/components/sheet-ui";
import { T } from "@/components/ui";
import { shortDate } from "@/lib/agriculture";
import type { Pack } from "@/lib/itinerary";
import { type Ideal, type SoilTestRow, type Trend, compareTests, daysBetween, stepsBetween } from "@/lib/soil-evolution";
import { colors } from "@/theme";

const TREND: Record<Trend, { fg: string; bg: string; Icon: typeof Equal; word: string }> = {
  better: { fg: colors.success, bg: colors.brand50, Icon: TrendingUp, word: "mieux" },
  worse: { fg: colors.danger, bg: colors.dangerBg, Icon: TrendingDown, word: "à surveiller" },
  up: { fg: colors.ink, bg: colors.surface, Icon: ArrowUpRight, word: "en hausse" },
  down: { fg: colors.ink, bg: colors.surface, Icon: ArrowDownRight, word: "en baisse" },
  same: { fg: colors.muted, bg: colors.surface, Icon: Equal, word: "stable" },
};

const fmt = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");
const day = (iso: string) => shortDate(iso.slice(0, 10));

/**
 * Évolution du sol (2027) : le dernier relevé face à un relevé précédent (au choix), et les
 * étapes de l'itinéraire technique faites entre les deux, pour relier les chiffres au travail.
 */
export function SoilEvolutionCard({ tests, pack, parcelId, ideals }: { tests: SoilTestRow[]; pack: Pack | null; parcelId: string; ideals: Record<string, Ideal> }) {
  const [pick, setPick] = useState(tests[1]?.id ?? "");
  const current = tests[0];
  if (!current) return null;
  if (tests.length < 2) {
    return (
      <SheetCard>
        <CardHead art="soil" title="Évolution du sol" hint={`Premier relevé, le ${day(current.measured_at)}.`} />
        <T style={{ color: colors.muted, fontSize: 15, lineHeight: 21 }}>Le prochain relevé sera comparé à celui-ci, avec les étapes de l&apos;itinéraire faites entre les deux.</T>
      </SheetCard>
    );
  }
  const previous = tests.find((t) => t.id === pick) ?? tests[1]!;
  const rows = compareTests(current, previous, ideals);
  const steps = stepsBetween(pack, parcelId, previous.measured_at, current.measured_at);
  const gap = daysBetween(previous.measured_at, current.measured_at);
  const better = rows.filter((r) => r.trend === "better").length;
  const worse = rows.filter((r) => r.trend === "worse").length;

  return (
    <SheetCard>
      <CardHead art="soil" title="Évolution du sol" hint={`Du ${day(previous.measured_at)} au ${day(current.measured_at)} · ${gap} jours`} />
      {tests.length > 2 ? (
        <ChipPick
          label="Comparer au relevé du"
          options={tests.slice(1, 6).map((t) => [t.id, day(t.measured_at)] as const)}
          value={previous.id}
          onChange={(v) => v && setPick(v)}
          clearable={false}
          height={36}
        />
      ) : null}

      {better || worse ? (
        <View style={styles.summary}>
          {better ? <Badge fg={colors.success} bg={colors.brand50} text={`${better} en progrès`} /> : null}
          {worse ? <Badge fg={colors.danger} bg={colors.dangerBg} text={`${worse} à surveiller`} /> : null}
        </View>
      ) : null}

      <View>
        {rows.map((r, i) => {
          const t = TREND[r.trend];
          const unit = r.unit ? ` ${r.unit}` : "";
          return (
            <View
              key={r.code}
              style={[styles.row, i > 0 && styles.rowLine]}
              accessible
              accessibilityLabel={`${r.label} : ${fmt(r.before)} puis ${fmt(r.after)}${unit}, ${t.word}`}
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <T style={{ fontSize: 15, fontWeight: "500" }} numberOfLines={1}>
                  {r.label}
                </T>
                <T style={{ color: colors.muted, fontSize: 13 }}>
                  {fmt(r.before)}
                  {" → "}
                  <T style={{ color: colors.ink, fontSize: 13, fontWeight: "600" }}>{fmt(r.after)}</T>
                  {unit}
                </T>
              </View>
              <View style={[styles.delta, { backgroundColor: t.bg }]}>
                <t.Icon size={15} color={t.fg} strokeWidth={2.4} />
                <T style={{ color: t.fg, fontSize: 13, fontWeight: "600" }}>{r.trend === "same" ? "stable" : `${r.delta > 0 ? "+" : ""}${fmt(r.delta)}`}</T>
              </View>
            </View>
          );
        })}
        {!rows.length ? <T style={{ color: colors.muted }}>Aucune valeur mesurée aux deux relevés.</T> : null}
      </View>

      <View style={styles.itin}>
        <T style={{ fontSize: 15, fontWeight: "600" }}>Itinéraire entre les deux relevés</T>
        {steps.length ? (
          steps.map((s, i) => (
            <View key={`${s.title}-${s.done_on}-${i}`} style={styles.step}>
              <View style={styles.rail}>
                <View style={styles.dot}>
                  <Check size={12} color="#fff" strokeWidth={3} />
                </View>
                {i < steps.length - 1 ? <View style={styles.line} /> : null}
              </View>
              <View style={{ flex: 1, minWidth: 0, paddingBottom: 10 }}>
                <T style={{ fontSize: 15, fontWeight: "500" }}>{s.title}</T>
                <T style={{ color: colors.muted, fontSize: 13 }}>{`${s.crop} · fait le ${shortDate(s.done_on)}${s.key ? " · étape clé" : ""}`}</T>
              </View>
            </View>
          ))
        ) : (
          <T style={{ color: colors.muted, fontSize: 14, lineHeight: 20 }}>Aucune étape de l&apos;itinéraire cochée sur cette parcelle entre ces deux relevés.</T>
        )}
      </View>
    </SheetCard>
  );
}

function Badge({ fg, bg, text }: { fg: string; bg: string; text: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <T style={{ color: fg, fontSize: 13, fontWeight: "600" }}>{text}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  badge: { height: 30, paddingHorizontal: 12, borderRadius: 15, justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.line },
  delta: { flexDirection: "row", alignItems: "center", gap: 4, height: 30, paddingHorizontal: 10, borderRadius: 15 },
  itin: { gap: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  step: { flexDirection: "row", gap: 12 },
  rail: { alignItems: "center", width: 22 },
  dot: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.leaf, alignItems: "center", justifyContent: "center" },
  line: { flex: 1, width: 2, backgroundColor: colors.brand50, marginTop: 2 },
});
