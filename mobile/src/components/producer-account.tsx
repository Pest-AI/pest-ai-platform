import * as Linking from "expo-linking";
import { KeyRound, MessageCircle } from "lucide-react-native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Alert, Button, T } from "@/components/ui";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { activationMessage, whatsappLink } from "@/lib/producer";
import type { components } from "@/lib/schema";
import { colors, radius } from "@/theme";

type Result = components["schemas"]["OpenAccount"];

/**
 * Compte PEST AI du producteur (lot 7, décision du 02/12/2026) : l'agent l'ouvre, lui ouvre
 * les parcelles qu'il exploite et transmet le code ; le producteur l'active sur son téléphone
 * (lien direct dans le message). Demande le réseau.
 */
export function ProducerAccount({
  producerId,
  firstName,
  hasAccount,
  workspace,
  onExpired,
  title = "Compte PEST AI du producteur",
}: {
  producerId: string;
  firstName: string;
  hasAccount: boolean;
  workspace: string;
  onExpired: () => void;
  title?: string;
}) {
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const open = async (reset = false) => {
    setBusy(true);
    setError(null);
    try {
      const path = `/api/v1/producers/${producerId}/account/${reset ? "reset/" : ""}`;
      setResult(await api.request<Result>(path, { method: "POST", workspace }));
      setConfirmReset(false);
    } catch (e) {
      if (e instanceof SessionExpiredError) onExpired();
      else if (e instanceof NetworkError) setError("Sans réseau : ouvrez le compte au retour de la connexion.");
      else setError(e instanceof ApiError ? e.message : "Action impossible.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.card}>
      <T style={{ fontSize: 16, fontWeight: "700" }}>{title}</T>
      {!result ? (
        <>
          <T style={{ color: colors.muted, lineHeight: 20 }}>
            {hasAccount
              ? "Compte ouvert. Un nouveau code remplace le précédent s'il n'est pas encore activé."
              : "Conseils du jour, voix en wolof, contact de l'agent. Ses parcelles lui sont ouvertes en consultation."}
          </T>
          {error ? <Alert>{error}</Alert> : null}
          <Button
            variant="secondary"
            label={hasAccount ? "Nouveau code d'activation" : "Ouvrir son compte"}
            icon={<KeyRound size={18} color={colors.forest} />}
            loading={busy}
            onPress={() => void open()}
          />
        </>
      ) : result.activation_code ? (
        <>
          <T style={{ color: colors.muted }}>Code à donner au producteur (valable 7 jours, une seule fois) :</T>
          <T mono style={styles.code} accessibilityLabel={`Code d'activation ${result.activation_code}`}>
            {result.activation_code}
          </T>
          {result.granted.length ? (
            <T style={{ fontSize: 14 }}>
              Parcelles ouvertes : {result.granted.map((p) => p.local_name || p.agroid).join(", ")}
            </T>
          ) : null}
          <Button
            label="Envoyer par WhatsApp"
            icon={<MessageCircle size={18} color="#fff" />}
            onPress={() =>
              void Linking.openURL(whatsappLink(result.phone, activationMessage(firstName, result.phone, result.activation_code ?? "")))
            }
          />
          <T style={{ color: colors.muted, fontSize: 13, lineHeight: 18 }}>
            Sur le téléphone du producteur : ouvrir le lien du message, saisir le code, puis choisir avec lui son code à 6 chiffres.
          </T>
        </>
      ) : (
        <>
          <Alert tone="info">Compte déjà activé : le producteur se connecte avec son numéro et son code à 6 chiffres.</Alert>
          {/* Lot 20F : code oublié, téléphone perdu ou changé. */}
          {confirmReset ? (
            <>
              <T style={{ lineHeight: 20 }}>
                Son code actuel ne marchera plus et il sera déconnecté de tous ses téléphones. Vous lui donnez un nouveau code d&apos;activation ; ses champs et ses messages ne
                bougent pas.
              </T>
              {error ? <Alert>{error}</Alert> : null}
              <Button label="Réinitialiser son accès" icon={<KeyRound size={18} color="#fff" />} loading={busy} onPress={() => void open(true)} />
              <Button variant="secondary" label="Annuler" onPress={() => setConfirmReset(false)} />
            </>
          ) : (
            <Button variant="secondary" label="Code oublié : réinitialiser son accès" icon={<KeyRound size={18} color={colors.forest} />} onPress={() => setConfirmReset(true)} />
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.canvas, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 10 },
  code: { fontSize: 30, letterSpacing: 3, color: colors.forest, fontWeight: "700" },
});
