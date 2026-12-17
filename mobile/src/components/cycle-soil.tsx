import { Shovel } from "lucide-react-native";
import { useEffect, useState } from "react";
import { View } from "react-native";

import { Card, T } from "@/components/ui";
import { SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { SUITABILITY, whenLabel } from "@/lib/crop-intents";
import { cachedGet } from "@/lib/offline-cache";
import type { components } from "@/lib/schema";
import { colors } from "@/theme";

type Prep = components["schemas"]["CycleSoilPreparation"];

/** Préparation du sol avant semis pour la culture du cycle (lot 16b), lisible hors ligne. */
export function CycleSoilPreparation({ cycleId, workspace, onExpired }: { cycleId: string; workspace: string; onExpired?: () => void }) {
  const [data, setData] = useState<Prep | null>(null);

  useEffect(() => {
    let cancelled = false;
    cachedGet<Prep>(api, `/api/v1/crop-cycles/${cycleId}/soil-preparation/`, { workspace })
      .then((r) => !cancelled && setData(r.data))
      .catch((e) => {
        if (e instanceof SessionExpiredError) onExpired?.();
      });
    return () => {
      cancelled = true;
    };
  }, [cycleId, workspace, onExpired]);

  if (!data || data.status !== "ok" || data.sown) return null;
  const c = data.crop;
  const s = SUITABILITY[c.suitability] ?? SUITABILITY.unknown!;
  const steps = c.preparation;
  return (
    <Card style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Shovel size={18} color={colors.forest} />
        <T style={{ flex: 1, fontSize: 16, fontWeight: "700" }}>Préparer le sol avant de semer</T>
      </View>
      <T style={{ fontWeight: "700", color: s.tone === "danger" ? colors.danger : s.tone === "warning" ? colors.warning : colors.success }}>{s.label}</T>
      {c.reasons.map((r) => (
        <T key={r} style={{ fontSize: 13, lineHeight: 18 }}>
          {r}
        </T>
      ))}
      {data.review?.current && data.review.note ? <T style={{ fontSize: 13, color: colors.forest }}>Consigne de l&apos;agronome : {data.review.note}</T> : null}
      {steps.map((step) => (
        <View key={step.code} style={{ gap: 1 }}>
          <T style={{ fontWeight: "700", fontSize: 13.5 }}>{step.title}</T>
          <T style={{ fontSize: 12, color: colors.forest }}>{whenLabel(step.days_before_sowing, step.due_date)}</T>
          {step.dose ? (
            <T style={{ fontSize: 13 }}>
              {step.dose.product} : {step.dose.for_parcel ? `${step.dose.for_parcel} pour la parcelle` : step.dose.per_hectare}
            </T>
          ) : step.detail ? (
            <T style={{ fontSize: 13, color: colors.muted, lineHeight: 18 }}>{step.detail}</T>
          ) : null}
        </View>
      ))}
    </Card>
  );
}
