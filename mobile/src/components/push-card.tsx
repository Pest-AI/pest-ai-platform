import { Bell, BellOff } from "lucide-react-native";
import { useEffect, useState } from "react";
import { View } from "react-native";

import { Button, T } from "@/components/ui";
import { api } from "@/lib/client";
import { type PushState, disablePush, enablePush, pushState } from "@/lib/push";
import { colors, radius } from "@/theme";

/**
 * Alertes sur le téléphone (lot 8) : proposées sur l'accueil tant qu'elles ne sont pas
 * activées ; une ligne discrète ensuite, pour les couper.
 */
export function PushCard({ personal }: { personal: boolean }) {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    void pushState(api)
      .then(setState)
      .catch(() => setState(null));
  }, []);

  if (!state || state === "unsupported" || state === "disabled") return null;

  const run = async (fn: typeof enablePush) => {
    setBusy(true);
    setFailed(false);
    try {
      setState(await fn(api));
    } catch {
      setFailed(true);
      setState("off");
    } finally {
      setBusy(false);
    }
  };

  if (state === "on") {
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Bell size={16} color={colors.success} />
        <T style={{ flex: 1, fontSize: 13, color: colors.muted }}>
          Alertes activées sur ce téléphone.
        </T>
        <Button
          variant="ghost"
          label="Couper"
          loading={busy}
          onPress={() => void run(disablePush)}
        />
      </View>
    );
  }

  return (
    <View
      style={{
        backgroundColor: colors.goldSoft,
        borderRadius: radius.lg,
        padding: 14,
        gap: 10,
      }}
    >
      <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
        {state === "denied" ? (
          <BellOff size={20} color={colors.warning} />
        ) : (
          <Bell size={20} color={colors.warning} />
        )}
        <T style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>
          {state === "install-first"
            ? "Pour recevoir les alertes sur cet iPhone, installez d'abord l'app : bouton Partager, puis « Sur l'écran d'accueil »."
            : state === "denied"
              ? "Les notifications sont bloquées pour cette app. Autorisez-les dans les réglages du téléphone."
              : personal
                ? "Recevez sur ce téléphone les alertes de pluie, de chaleur et de travaux, et les réponses de votre agent."
                : "Recevez sur ce téléphone les demandes d'aide des producteurs et les réponses aux diagnostics."}
        </T>
      </View>
      {failed ? (
        <T style={{ fontSize: 13, color: colors.danger }}>
          Activation impossible pour l&apos;instant. Vérifiez le réseau et
          réessayez.
        </T>
      ) : null}
      {state === "off" ? (
        <Button
          label="Activer les alertes"
          icon={<Bell size={18} color="#fff" />}
          loading={busy}
          onPress={() => void run(enablePush)}
        />
      ) : null}
    </View>
  );
}
