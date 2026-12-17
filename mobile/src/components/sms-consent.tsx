import { Check, MessageSquareText } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { T } from "@/components/ui";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { colors, radius } from "@/theme";

/** Case « accepte les SMS » (lot 17). Contrôlée par le parent. */
export function SmsConsentCheck({ value, onChange, name }: { value: boolean; onChange: (v: boolean) => void; name?: string }) {
  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value }}
      style={styles.check}
    >
      <View style={[styles.box, value && styles.boxOn]}>{value ? <Check size={14} color="#fff" /> : null}</View>
      <View style={{ flex: 1 }}>
        <T style={{ fontSize: 14, fontWeight: "700" }}>{name ? `${name} accepte les SMS` : "Accepte les SMS"}</T>
        <T style={{ fontSize: 13, color: colors.muted, lineHeight: 18 }}>
          Conseils de la semaine et alertes (pluie, culture, réponse de l&apos;agronome), dans sa langue. Gratuit pour le producteur, qui peut arrêter à tout moment.
        </T>
      </View>
    </Pressable>
  );
}

/** Carte de la fiche producteur : accord pour les SMS, modifiable en ligne. */
export function SmsConsentCard({
  producerId,
  firstName,
  initial,
  hasPhone,
  canEdit,
  workspace,
  onExpired,
}: {
  producerId: string;
  firstName: string;
  initial: boolean;
  hasPhone: boolean;
  canEdit: boolean;
  workspace: string;
  onExpired: () => void;
}) {
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function change(next: boolean) {
    setBusy(true);
    setMessage(null);
    try {
      await api.request(`/api/v1/producers/${producerId}/sms-consent/`, {
        workspace,
        method: "POST",
        body: { sms_consent: next },
      });
      setValue(next);
      setMessage(next ? "Accord enregistré. Un SMS de bienvenue part avec son code producteur." : "Il ne recevra plus de SMS.");
    } catch (e) {
      if (e instanceof SessionExpiredError) return onExpired();
      setMessage(e instanceof NetworkError ? "Cette action demande le réseau." : e instanceof ApiError ? e.message : "Une erreur est survenue.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.card}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <MessageSquareText size={18} color={colors.forest} />
        <T style={{ fontSize: 16, fontWeight: "700" }}>SMS</T>
      </View>
      {!hasPhone ? (
        <T style={{ color: colors.muted }}>Ajoutez un téléphone pour qu&apos;il reçoive ses conseils par SMS.</T>
      ) : canEdit ? (
        <View style={{ opacity: busy ? 0.5 : 1 }} pointerEvents={busy ? "none" : "auto"}>
          <SmsConsentCheck value={value} onChange={(v) => void change(v)} name={firstName} />
        </View>
      ) : (
        <T>{value ? `${firstName} reçoit ses conseils par SMS.` : `${firstName} ne reçoit pas de SMS.`}</T>
      )}
      {message ? <T style={{ fontSize: 13, color: colors.muted }}>{message}</T> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  check: { flexDirection: "row", alignItems: "flex-start", gap: 10, paddingVertical: 4 },
  box: {
    width: 24,
    height: 24,
    marginTop: 1,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.forest,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.canvas,
  },
  boxOn: { backgroundColor: colors.forest },
  card: { gap: 8, padding: 16, borderRadius: radius.lg, backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.line },
});
