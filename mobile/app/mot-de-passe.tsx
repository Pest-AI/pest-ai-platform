import { Redirect, useRouter } from "expo-router";
import { Check, Eye, EyeOff, KeyRound, Lock } from "lucide-react-native";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BandTitle, GreenBand } from "@/components/agent-ui";
import { SECURITY_TABS, SegmentTabs } from "@/components/segment-tabs";
import { CardHead, SheetButton, SheetCard } from "@/components/sheet-ui";
import { Alert, Input, T } from "@/components/ui";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { formColumn } from "@/lib/layout";
import { useSession } from "@/lib/session";
import { colors } from "@/theme";

/** Message d'erreur d'un champ renvoyé par l'API (`{"new_password": ["…"]}`). */
function fieldError(body: unknown, field: string): string | null {
  if (!body || typeof body !== "object") return null;
  const v = (body as Record<string, unknown>)[field];
  return Array.isArray(v) ? v.map(String).join(" ") : typeof v === "string" ? v : null;
}

/** Changer son mot de passe (`POST /me/password/`) : l'actuel, puis le nouveau deux fois. */
export default function PasswordScreen() {
  const { status, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<{ current?: string | null; next?: string | null; general?: string | null }>({});
  const [done, setDone] = useState(false);

  if (status === "signedOut") return <Redirect href="/connexion" />;

  const mismatch = again.length > 0 && again !== next;
  const ready = current.length > 0 && next.length >= 8 && again === next && !busy;

  const submit = async () => {
    setErrors({});
    setBusy(true);
    try {
      await api.request("/api/v1/me/password/", { method: "POST", body: { current_password: current, new_password: next } });
      setDone(true);
      setCurrent("");
      setNext("");
      setAgain("");
    } catch (e) {
      if (e instanceof SessionExpiredError) return expire();
      if (e instanceof NetworkError) setErrors({ general: "Pas de réseau : le mot de passe se change en ligne. Réessayez avec du réseau." });
      else if (e instanceof ApiError)
        setErrors({ current: fieldError(e.body, "current_password"), next: fieldError(e.body, "new_password"), general: fieldError(e.body, "current_password") || fieldError(e.body, "new_password") ? null : e.message });
      else setErrors({ general: "Une erreur est survenue." });
    } finally {
      setBusy(false);
    }
  };


  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.surface }} contentContainerStyle={{ paddingBottom: insets.bottom + 32 }} keyboardShouldPersistTaps="handled">
      <GreenBand bottom={56}>
        <View style={[formColumn, { width: "100%" }]}>
          <BandTitle title="Sécurité" subtitle="Code PIN et mot de passe" onBack={() => (router.canGoBack() ? router.back() : router.replace("/accueil"))} />
        </View>
      </GreenBand>
      <View style={[formColumn, { paddingHorizontal: 20, marginTop: 14, gap: 16 }]}>
        <SegmentTabs tabs={SECURITY_TABS} active="password" />
        {done ? (
          <SheetCard style={{ alignItems: "center" }}>
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" }}>
              <Check size={32} color={colors.forest} strokeWidth={2.6} />
            </View>
            <T style={{ fontSize: 20, fontWeight: "600" }}>Mot de passe changé</T>
            <T style={{ color: colors.muted, textAlign: "center" }}>Utilisez-le la prochaine fois que vous vous connectez sans code PIN.</T>
            <SheetButton label="Retour" tone="primary" onPress={() => (router.canGoBack() ? router.back() : router.replace("/accueil"))} />
          </SheetCard>
        ) : (
          <SheetCard>
            <CardHead art="shield" title="Changer mon mot de passe" hint="8 caractères au moins, pas trop simple." />
            <View style={{ gap: 6 }}>
              <T style={{ fontSize: 14, fontWeight: "500" }}>Mot de passe actuel</T>
              <Input
                icon={<Lock size={20} color={colors.muted} />}
                value={current}
                onChangeText={setCurrent}
                secureTextEntry={!show}
                autoComplete="current-password"
                textContentType="password"
                accessibilityLabel="Mot de passe actuel"
                invalid={Boolean(errors.current)}
              />
              {errors.current ? <T style={{ color: colors.danger, fontSize: 13 }}>{errors.current}</T> : null}
            </View>
            <View style={{ gap: 6 }}>
              <T style={{ fontSize: 14, fontWeight: "500" }}>Nouveau mot de passe</T>
              <Input
                icon={<KeyRound size={20} color={colors.muted} />}
                value={next}
                onChangeText={setNext}
                secureTextEntry={!show}
                autoComplete="new-password"
                textContentType="newPassword"
                accessibilityLabel="Nouveau mot de passe"
                invalid={Boolean(errors.next)}
              />
              {errors.next ? (
                <T style={{ color: colors.danger, fontSize: 13 }}>{errors.next}</T>
              ) : next.length > 0 && next.length < 8 ? (
                <T style={{ color: colors.muted, fontSize: 13 }}>{`Encore ${8 - next.length} caractère${8 - next.length > 1 ? "s" : ""} au moins.`}</T>
              ) : null}
            </View>
            <View style={{ gap: 6 }}>
              <T style={{ fontSize: 14, fontWeight: "500" }}>Confirmer le nouveau mot de passe</T>
              <Input
                icon={<KeyRound size={20} color={colors.muted} />}
                value={again}
                onChangeText={setAgain}
                secureTextEntry={!show}
                autoComplete="new-password"
                textContentType="newPassword"
                accessibilityLabel="Confirmer le nouveau mot de passe"
                invalid={mismatch}
                onSubmitEditing={() => ready && void submit()}
              />
              {mismatch ? <T style={{ color: colors.danger, fontSize: 13 }}>Les deux mots de passe ne sont pas identiques.</T> : null}
            </View>
            <Pressable onPress={() => setShow(!show)} accessibilityRole="switch" accessibilityState={{ checked: show }} style={{ flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", paddingVertical: 4 }} hitSlop={6}>
              {show ? <EyeOff size={20} color={colors.forest} /> : <Eye size={20} color={colors.forest} />}
              <T style={{ color: colors.forest, fontSize: 15 }}>{show ? "Masquer les mots de passe" : "Afficher les mots de passe"}</T>
            </Pressable>
            {errors.general ? <Alert tone="danger">{errors.general}</Alert> : null}
            <SheetButton label="Enregistrer" tone="primary" onPress={() => void submit()} busy={busy} disabled={!ready} />
          </SheetCard>
        )}
        <T style={{ color: colors.muted, fontSize: 13, textAlign: "center", paddingHorizontal: 10 }}>
          Mot de passe oublié ? Votre administrateur de coopérative peut réinitialiser votre accès.
        </T>
      </View>
    </ScrollView>
  );
}
