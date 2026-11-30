import { Camera, Check } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { RemoteImage } from "@/components/photos";
import { Avatar, Button, T } from "@/components/ui";
import { NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { submit as submitOp } from "@/lib/outbox";
import { attachmentBody, takePhoto } from "@/lib/photos";
import type { components } from "@/lib/schema";
import { useSession } from "@/lib/session";
import { colors, radius } from "@/theme";

type Attachment = components["schemas"]["Attachment"];

/**
 * Photo du producteur : prise seulement avec son accord, donné à voix haute et coché par
 * l'agent (l'accord est daté sur le serveur). Sans accord, la fiche garde ses initiales.
 */
export function ProducerPhoto({
  producerId,
  name,
  initials,
  photo,
  canAdd,
  onAdded,
}: {
  producerId: string;
  name: string;
  initials: string;
  photo: Attachment | null;
  canAdd: boolean;
  onAdded: () => void;
}) {
  const { workspace, expire } = useSession();
  const [asking, setAsking] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function shoot() {
    if (!workspace || !consent) return;
    setBusy(true);
    setMessage(null);
    try {
      const file = await takePhoto();
      if (!file) return;
      const r = await submitOp(api, {
        workspace,
        entity_type: "attachment",
        params: {},
        payload: attachmentBody(file, "photo_producer", { producer: producerId }, { consent: true }),
        label: `Photo du producteur · ${name}`,
      });
      setAsking(false);
      setConsent(false);
      if (r.kind === "applied") onAdded();
      else setMessage("Photo gardée sur le téléphone : envoi au retour du réseau.");
    } catch (e) {
      if (e instanceof SessionExpiredError) return expire();
      setMessage(e instanceof NetworkError ? "Pas de réseau. Réessayez." : e instanceof Error ? e.message : "Photo impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ alignItems: "center", gap: 8 }}>
      {photo ? <RemoteImage url={photo.url} size={88} round label={`Photo de ${name}`} /> : <Avatar initials={initials} size={72} />}
      {canAdd && !asking ? (
        <Pressable onPress={() => setAsking(true)} accessibilityRole="button" hitSlop={6} style={styles.link}>
          <Camera size={14} color={colors.forest} />
          <T style={{ color: colors.forest, fontWeight: "600", fontSize: 13 }}>{photo ? "Changer la photo" : "Ajouter une photo"}</T>
        </Pressable>
      ) : null}
      {asking ? (
        <View style={styles.consent}>
          <T style={{ fontWeight: "600" }}>Accord du producteur</T>
          <T style={{ color: colors.muted, fontSize: 13, lineHeight: 18 }}>
            Demandez-lui s&apos;il accepte d&apos;être photographié. La photo reste dans sa fiche, visible seulement par son organisation.
          </T>
          <Pressable
            onPress={() => setConsent((c) => !c)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: consent }}
            style={styles.check}
          >
            <View style={[styles.box, consent && styles.boxOn]}>{consent ? <Check size={14} color="#fff" /> : null}</View>
            <T style={{ flex: 1, fontSize: 14 }}>{name} accepte d&apos;être photographié(e)</T>
          </Pressable>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Button label="Annuler" variant="secondary" onPress={() => { setAsking(false); setConsent(false); }} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label="Prendre la photo" onPress={() => void shoot()} disabled={!consent} loading={busy} />
            </View>
          </View>
        </View>
      ) : null}
      {message ? <T style={{ color: colors.muted, fontSize: 13, textAlign: "center" }}>{message}</T> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  link: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 4 },
  consent: { alignSelf: "stretch", gap: 10, padding: 14, borderRadius: radius.md, backgroundColor: colors.brand50, marginTop: 4 },
  check: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: colors.forest, alignItems: "center", justifyContent: "center", backgroundColor: colors.canvas },
  boxOn: { backgroundColor: colors.forest },
});
