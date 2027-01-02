import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { SECURITY_TABS, SegmentTabs } from "@/components/segment-tabs";
import { Check, ChevronLeft, Lock } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RoundButton } from "@/components/agent-ui";
import { PinDots, PinKeypad } from "@/components/pin-pad";
import { Button, Input, T } from "@/components/ui";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { formColumn } from "@/lib/layout";
import { peekPasswordForPin, takePasswordForPin, weakPin } from "@/lib/pin";
import { useSession } from "@/lib/session";
import { colors } from "@/theme";

type Phase = "password" | "current" | "first" | "confirm" | "done";

/**
 * Choisir ou changer son code PIN (lot 19G, maquette « Créer mon code PIN ») : 6 chiffres, deux
 * fois. Juste après une connexion par mot de passe, le mot de passe tapé autorise le choix ;
 * sinon l'app demande le code actuel (ou le mot de passe s'il n'y a pas encore de code).
 */
export default function PinScreen() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const { status, me, reload, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [handoff] = useState(() => peekPasswordForPin());
  const changing = Boolean(me?.has_pin);
  const [phase, setPhase] = useState<Phase>(handoff ? "first" : changing ? "current" : "password");
  const [password, setPassword] = useState(handoff ?? "");
  const [current, setCurrent] = useState("");
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (status === "signedOut") return <Redirect href="/connexion" />;

  /** Depuis le menu ou le profil (pas juste après une connexion) : onglets Code PIN / Mot de passe. */
  const tabs = !handoff && from !== "espaces";

  const leave = () => {
    takePasswordForPin();
    if (from === "espaces" && router.canGoBack()) router.back();
    else router.replace("/");
  };

  async function save(pin: string) {
    setBusy(true);
    setError(null);
    try {
      await api.request("/api/v1/me/pin/", {
        method: "POST",
        body: { pin, ...(current ? { current_pin: current } : { current_password: password }) },
      });
      setPassword("");
      takePasswordForPin(); // effacé de la mémoire
      await reload();
      setPhase("done");
    } catch (e) {
      setFirst("");
      setSecond("");
      if (e instanceof SessionExpiredError) return expire();
      if (e instanceof NetworkError) {
        setPhase("first");
        return setError("Choisir son code demande le réseau. Réessayez dès qu'il revient.");
      }
      const body = (e instanceof ApiError ? e.body : null) as { current?: string[]; pin?: string[]; detail?: string } | null;
      if (body?.current || (e instanceof ApiError && e.status === 423)) {
        setCurrent("");
        setPhase(changing ? "current" : "password");
        return setError(body?.current?.[0] ?? body?.detail ?? "Code actuel incorrect.");
      }
      setPhase("first");
      setError(body?.pin?.[0] ?? (e instanceof ApiError ? e.message : "Une erreur est survenue."));
    } finally {
      setBusy(false);
    }
  }

  if (phase === "done") {
    return (
      <View style={[styles.done, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 32 }]}>
        <View style={styles.doneBadge}>
          <Check size={42} color={colors.night} strokeWidth={2.6} />
        </View>
        <T style={{ color: "#fff", fontSize: 24, fontWeight: "700", textAlign: "center" }} accessibilityRole="header">
          Code PIN enregistré
        </T>
        <T style={{ color: colors.onForestMuted, fontSize: 15, fontWeight: "700", textAlign: "center", lineHeight: 21 }}>
          La prochaine fois : votre numéro et ces 6 chiffres. Ne les donnez à personne.
        </T>
        <Pressable onPress={leave} accessibilityRole="button" style={({ pressed }) => [styles.white, pressed && { opacity: 0.85 }]}>
          <T style={{ color: colors.forest, fontSize: 17, fontWeight: "700" }}>Continuer</T>
        </Pressable>
      </View>
    );
  }

  const title =
    phase === "password"
      ? "Votre mot de passe"
      : phase === "current"
        ? "Code actuel"
        : phase === "first"
          ? "Choisissez 6 chiffres"
          : "Encore une fois";
  const value = phase === "current" ? current : phase === "first" ? first : second;

  const onComplete = (v: string) => {
    if (phase === "current") {
      setPhase("first");
      return;
    }
    if (phase === "first") {
      const weak = weakPin(v);
      if (weak) {
        setFirst("");
        return setError(weak);
      }
      setPhase("confirm");
      return;
    }
    if (v !== first) {
      setFirst("");
      setSecond("");
      setPhase("first");
      return setError("Les deux codes sont différents");
    }
    void save(v);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface, paddingTop: insets.top + 14, paddingBottom: insets.bottom + 18 }}>
      <View style={[formColumn, { flex: 1, paddingHorizontal: 20, gap: 14 }]}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={styles.back}>
            <RoundButton Icon={ChevronLeft} label="Retour" onPress={leave} />
          </View>
          <T style={{ flex: 1, fontSize: 20, fontWeight: "600" }} accessibilityRole="header">
            {tabs ? "Sécurité" : changing ? "Changer mon code PIN" : "Mon code PIN"}
          </T>
          {!changing && from !== "espaces" ? (
            <Pressable onPress={leave} accessibilityRole="button" hitSlop={8}>
              <T style={{ color: colors.forest, fontWeight: "700" }}>Plus tard</T>
            </Pressable>
          ) : null}
        </View>

        {tabs ? <SegmentTabs tabs={SECURITY_TABS} active="pin" /> : null}
        <View style={{ alignItems: "center", gap: 14, marginTop: 12 }}>
          <View style={[styles.lock, error ? { backgroundColor: colors.dangerBg } : null]}>
            <Lock size={34} color={error ? colors.danger : colors.forest} strokeWidth={2} />
          </View>
          <T style={{ fontSize: 20, fontWeight: "700" }} accessibilityLiveRegion="polite">
            {title}
          </T>
          {phase === "password" ? (
            <T style={{ color: colors.muted, fontWeight: "700", textAlign: "center" }}>Pour protéger votre compte, confirmez d&apos;abord votre mot de passe.</T>
          ) : (
            <PinDots value={value} error={Boolean(error)} />
          )}
          <T style={{ minHeight: 20, color: colors.danger, fontSize: 14, fontWeight: "700", textAlign: "center" }} accessibilityLiveRegion="assertive">
            {error ?? ""}
          </T>
        </View>

        {phase === "password" ? (
          <View style={{ gap: 12 }}>
            <Input
              accessibilityLabel="Mot de passe"
              icon={<Lock size={18} color={colors.muted} />}
              placeholder="Mot de passe"
              secureTextEntry
              autoComplete="current-password"
              value={password}
              onChangeText={setPassword}
              onSubmitEditing={() => password && setPhase("first")}
            />
            <Button
              label="Continuer"
              disabled={!password}
              onPress={() => {
                setError(null);
                setPhase("first");
              }}
            />
          </View>
        ) : (
          <>
            <View style={{ flex: 1 }} />
            <PinKeypad
              value={value}
              disabled={busy}
              onChange={(v) => {
                if (error) setError(null);
                if (phase === "current") setCurrent(v);
                else if (phase === "first") setFirst(v);
                else setSecond(v);
              }}
              onComplete={onComplete}
            />
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  back: { borderRadius: 999, backgroundColor: colors.forest },
  lock: { width: 72, height: 72, borderRadius: 24, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  done: { flex: 1, backgroundColor: colors.forest, alignItems: "center", justifyContent: "center", gap: 16, paddingHorizontal: 28 },
  doneBadge: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  white: { marginTop: 18, height: 60, paddingHorizontal: 40, borderRadius: 22, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
});
