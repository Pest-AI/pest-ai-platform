import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Eye, EyeOff, KeyRound, Lock } from "lucide-react-native";
import { useState } from "react";
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PhoneInput } from "@/components/phone-input";
import { PinDots, PinKeypad } from "@/components/pin-pad";
import { Alert, Button, Input, T } from "@/components/ui";
import { ApiError, NetworkError } from "@/lib/api";
import { api } from "@/lib/client";
import { DEFAULT_COUNTRY, splitPhone, toInternationalPhone } from "@/lib/phone";
import { weakPin } from "@/lib/pin";
import { useSession } from "@/lib/session";
import { formColumn } from "@/lib/layout";
import { colors } from "@/theme";

const MIN_PASSWORD = 8; // même règle que l'API (MinimumLengthValidator)

/**
 * Activation par mot de passe (agents, agronomes qui le préfèrent) : l'écran d'avant le lot 20A.
 * Activation du compte d'un agent créé par PEST AI : numéro, code d'activation reçu, puis mot
 * de passe choisi. L'app se connecte ensuite directement. Le lien envoyé à l'agent
 * (/activer?tel=+221…) préremplit son numéro.
 * (Le code par SMS — OTP, D-14 — s'ajoutera à cette étape plus tard.)
 */
function PasswordActivation({ onPin }: { onPin: () => void }) {
  const { status, signIn } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { tel } = useLocalSearchParams<{ tel?: string }>();
  const prefill = typeof tel === "string" && /^\+\d{8,15}$/.test(tel) ? splitPhone(tel) : null;
  const [country, setCountry] = useState(prefill?.country.iso ?? DEFAULT_COUNTRY);
  const [phone, setPhone] = useState(prefill?.national ?? "");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (status === "signedIn") return <Redirect href="/" />;

  async function submit() {
    setError(null);
    const e164 = toInternationalPhone(phone, country);
    if (!e164 || !code.trim() || !password) return setError("Renseignez votre numéro, le code et un mot de passe.");
    if (password.length < MIN_PASSWORD) return setError(`Mot de passe trop court : ${MIN_PASSWORD} caractères au moins.`);
    if (password !== confirm) return setError("Les deux mots de passe ne sont pas identiques.");
    setBusy(true);
    try {
      await api.activate(e164, code, { password });
      await signIn(e164, password);
    } catch (e) {
      if (e instanceof NetworkError) setError("Pas de connexion au serveur. Vérifiez votre réseau et réessayez.");
      else if (e instanceof ApiError) setError(e.message);
      else setError("Une erreur est survenue. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[formColumn, { flexGrow: 1, backgroundColor: colors.canvas, paddingTop: insets.top + 12, paddingHorizontal: 22, paddingBottom: insets.bottom + 24 }]}
      >
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Retour" hitSlop={10} style={{ alignSelf: "flex-start", paddingVertical: 8 }}>
          <ArrowLeft size={24} color={colors.ink} />
        </Pressable>
        <T style={{ fontSize: 28, fontWeight: "700", marginTop: 8 }} accessibilityRole="header">
          Activer mon compte
        </T>
        <T style={{ fontSize: 15, color: colors.muted, marginTop: 6, lineHeight: 21 }}>
          Votre organisation vous a enregistré et vous a transmis un code d&apos;activation. Choisissez ensuite votre mot de passe.
        </T>

        {error ? (
          <View style={{ marginTop: 18 }}>
            <Alert>{error}</Alert>
          </View>
        ) : null}

        <View style={{ gap: 14, marginTop: 22 }}>
          <View style={{ gap: 6 }}>
            <T style={{ fontSize: 14, fontWeight: "700" }}>Numéro de téléphone</T>
            <PhoneInput country={country} onCountryChange={setCountry} value={phone} onChangeText={setPhone} />
          </View>
          <View style={{ gap: 6 }}>
            <T style={{ fontSize: 14, fontWeight: "700" }}>Code d&apos;activation</T>
            <Input
              accessibilityLabel="Code d'activation"
              icon={<KeyRound size={18} color={colors.muted} />}
              placeholder="Code reçu de votre organisation"
              autoCapitalize="characters"
              autoCorrect={false}
              autoComplete="one-time-code"
              value={code}
              onChangeText={setCode}
            />
          </View>
          <View style={{ gap: 6 }}>
            <T style={{ fontSize: 14, fontWeight: "700" }}>Nouveau mot de passe</T>
            <Input
              accessibilityLabel="Nouveau mot de passe"
              icon={<Lock size={18} color={colors.muted} />}
              placeholder={`${MIN_PASSWORD} caractères au moins`}
              secureTextEntry={!show}
              autoComplete="new-password"
              textContentType="newPassword"
              value={password}
              onChangeText={setPassword}
              end={
                <Pressable onPress={() => setShow((v) => !v)} accessibilityRole="button" accessibilityLabel={show ? "Masquer" : "Afficher"} hitSlop={10} style={{ paddingHorizontal: 14 }}>
                  {show ? <EyeOff size={20} color={colors.muted} /> : <Eye size={20} color={colors.muted} />}
                </Pressable>
              }
            />
            <Input
              accessibilityLabel="Confirmer le mot de passe"
              icon={<Lock size={18} color={colors.muted} />}
              placeholder="Confirmer le mot de passe"
              secureTextEntry={!show}
              autoComplete="new-password"
              value={confirm}
              onChangeText={setConfirm}
              returnKeyType="go"
              onSubmitEditing={submit}
            />
          </View>
          <Button label="Activer et me connecter" loading={busy} onPress={submit} style={{ marginTop: 6 }} />
          <Pressable onPress={onPin} accessibilityRole="button" style={{ alignSelf: "center", padding: 12 }}>
            <T style={{ color: colors.forest, fontWeight: "700" }}>Plutôt un code PIN à 6 chiffres</T>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

type Step = "numero" | "langue" | "pin" | "confirm" | "ready" | "done";
const LANGS = [
  ["wo", "WO", "Wolof"],
  ["fr", "FR", "Français"],
] as const;

/**
 * Première connexion (lot 20A, maquettes « Numéro », « Langue », « Créer mon code PIN ») :
 * numéro et code reçu de l'agent ou de la coopérative, langue, puis code PIN à 6 chiffres, deux
 * fois. Pas de mot de passe à inventer ; l'app se connecte ensuite avec ce code.
 */
export default function ActivationScreen() {
  const { status, signInWithPin, me } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { tel, mode } = useLocalSearchParams<{ tel?: string; mode?: string }>();
  const prefill = typeof tel === "string" && /^\+\d{8,15}$/.test(tel) ? splitPhone(tel) : null;
  const [password, setPassword] = useState(mode === "mot-de-passe");
  const [step, setStep] = useState<Step>("numero");
  const [country, setCountry] = useState(prefill?.country.iso ?? DEFAULT_COUNTRY);
  const [phone, setPhone] = useState(prefill?.national ?? "");
  const [code, setCode] = useState("");
  const [language, setLanguage] = useState<"wo" | "fr">("wo");
  const [pin, setPin] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (password) return <PasswordActivation onPin={() => setPassword(false)} />;
  if (status === "signedIn" && step !== "done") return <Redirect href="/" />;

  const e164 = toInternationalPhone(phone, country);

  async function activate(chosen: string) {
    setBusy(true);
    setError(null);
    try {
      await api.activate(e164, code, { pin: chosen, language });
    } catch (e) {
      setPin("");
      setAgain("");
      if (e instanceof NetworkError) {
        setStep("pin");
        return setError("Pas de réseau. Réessayez dès qu'il revient.");
      }
      const msg = e instanceof ApiError ? e.message : "Une erreur est survenue. Réessayez.";
      // Code d'activation ou numéro refusé : retour à la première étape.
      setStep(/simple|chiffres/i.test(msg) ? "pin" : "numero");
      setError(msg);
      setBusy(false);
      return;
    }
    // Le compte est activé et le code d'activation est consommé : un échec de la connexion qui
    // suit ne doit jamais renvoyer à la saisie du code (il serait alors refusé, « invalide ou
    // expiré »). Le producteur se connecte avec son numéro et le code PIN qu'il vient de choisir.
    try {
      await signInWithPin(e164, chosen);
      setStep("done");
    } catch {
      setStep("ready");
    } finally {
      setBusy(false);
    }
  }

  const pad = { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 };

  if (step === "ready") {
    return (
      <View style={[styles.screen, pad, { justifyContent: "center", gap: 16 }]}>
        <View style={styles.badge}>
          <Check size={34} color={colors.night} strokeWidth={2.8} />
        </View>
        <T style={styles.title} accessibilityRole="header">
          Compte activé
        </T>
        <T style={styles.sub}>Connectez-vous maintenant avec votre numéro et le code à 6 chiffres que vous venez de choisir.</T>
        <Pressable onPress={() => router.replace("/connexion")} accessibilityRole="button" style={({ pressed }) => [styles.white, pressed && { opacity: 0.85 }]}>
          <T style={{ color: colors.forest, fontSize: 18, fontWeight: "700" }}>Se connecter</T>
        </Pressable>
      </View>
    );
  }

  if (step === "done") {
    return (
      <View style={[styles.screen, pad, { justifyContent: "center", gap: 16 }]}>
        <Image source={require("../assets/brand/fary.png")} style={styles.fary} resizeMode="contain" accessibilityLabel="Fary, la mascotte PEST AI" />
        <View style={styles.badge}>
          <Check size={34} color={colors.night} strokeWidth={2.8} />
        </View>
        <T style={styles.title} accessibilityRole="header">
          {language === "wo" ? "Dalal ak jàmm" : "Bienvenue"}
          {me?.first_name ? ` ${me.first_name}` : ""}
        </T>
        <T style={styles.sub}>Votre compte est prêt. La prochaine fois : votre numéro et votre code.</T>
        <Pressable onPress={() => router.replace("/")} accessibilityRole="button" style={({ pressed }) => [styles.white, pressed && { opacity: 0.85 }]}>
          <T style={{ color: colors.forest, fontSize: 18, fontWeight: "700" }}>Commencer</T>
        </Pressable>
      </View>
    );
  }

  if (step === "pin" || step === "confirm") {
    const value = step === "pin" ? pin : again;
    return (
      <View style={[styles.screen, pad]}>
        <View style={[formColumn, { flex: 1, width: "100%", alignItems: "center", gap: 12 }]}>
          <Pressable
            onPress={() => {
              setError(null);
              setPin("");
              setAgain("");
              setStep(step === "pin" ? "langue" : "pin");
            }}
            accessibilityRole="button"
            accessibilityLabel="Retour"
            style={styles.backDark}
          >
            <ChevronLeft size={24} color="#fff" />
          </Pressable>
          <View style={styles.lockDark}>
            <Lock size={30} color={colors.night} strokeWidth={2.2} />
          </View>
          <T style={styles.title} accessibilityRole="header">
            {step === "pin" ? "Choisissez votre code" : "Encore une fois"}
          </T>
          <T style={styles.sub}>6 chiffres, faciles à retenir pour vous seul.</T>
          <View style={{ marginTop: 10 }}>
            <PinDots value={value} error={Boolean(error)} dark />
          </View>
          <T style={{ minHeight: 40, color: "#FFB4A9", fontSize: 14, fontWeight: "700", textAlign: "center" }} accessibilityLiveRegion="assertive">
            {error ?? ""}
          </T>
          <View style={{ flex: 1 }} />
          <PinKeypad
            dark
            value={value}
            disabled={busy}
            onChange={(v) => {
              if (error) setError(null);
              if (step === "pin") setPin(v);
              else setAgain(v);
            }}
            onComplete={(v) => {
              if (step === "pin") {
                const weak = weakPin(v);
                if (weak) {
                  setPin("");
                  return setError(weak);
                }
                return setStep("confirm");
              }
              if (v !== pin) {
                setPin("");
                setAgain("");
                setStep("pin");
                return setError("Les deux codes sont différents");
              }
              void activate(v);
            }}
          />
        </View>
      </View>
    );
  }

  if (step === "langue") {
    return (
      <View style={[styles.screen, pad]}>
        <View style={[formColumn, { flex: 1, width: "100%", gap: 14 }]}>
          <Pressable onPress={() => setStep("numero")} accessibilityRole="button" accessibilityLabel="Retour" style={styles.backDark}>
            <ChevronLeft size={24} color="#fff" />
          </Pressable>
          <Image source={require("../assets/brand/fary.png")} style={[styles.fary, { alignSelf: "center" }]} resizeMode="contain" accessibilityLabel="Fary, la mascotte PEST AI" />
          <T style={[styles.title, { textAlign: "center" }]} accessibilityRole="header">
            Làkk · Langue
          </T>
          <View style={{ flex: 1 }} />
          {LANGS.map(([value, short, label]) => (
            <Pressable
              key={value}
              onPress={() => {
                setLanguage(value);
                setStep("pin");
              }}
              accessibilityRole="button"
              accessibilityLabel={label}
              style={({ pressed }) => [styles.lang, language === value && { borderColor: colors.gold }, pressed && { opacity: 0.85 }]}
            >
              <View style={styles.langTag}>
                <T style={{ color: colors.gold, fontWeight: "700" }}>{short}</T>
              </View>
              <T style={{ flex: 1, fontSize: 22, fontWeight: "700" }}>{label}</T>
              <ChevronRight size={24} color={colors.forest} />
            </Pressable>
          ))}
          <T style={[styles.sub, { marginTop: 6 }]}>Conseils et alertes dans cette langue. Modifiable dans votre profil.</T>
        </View>
      </View>
    );
  }

  // ── Numéro et code d'activation ─────────────────────────────────────────
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" style={{ backgroundColor: colors.forest }} contentContainerStyle={[formColumn, { flexGrow: 1, paddingHorizontal: 22 }, pad]}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Retour" style={styles.backDark}>
          <ChevronLeft size={24} color="#fff" />
        </Pressable>
        <Image source={require("../assets/brand/fary.png")} style={[styles.fary, { alignSelf: "center" }]} resizeMode="contain" accessibilityLabel="Fary, la mascotte PEST AI" />
        <T style={[styles.title, { textAlign: "center" }]} accessibilityRole="header">
          Bienvenue sur PEST AI
        </T>
        <T style={[styles.sub, { marginTop: 6 }]}>Votre agent ou votre coopérative vous a donné un code. Il sert une seule fois.</T>
        {error ? (
          <View style={{ marginTop: 16 }}>
            <Alert>{error}</Alert>
          </View>
        ) : null}
        <View style={styles.card}>
          <T style={{ fontSize: 14, fontWeight: "700" }}>Mon numéro</T>
          <PhoneInput country={country} onCountryChange={setCountry} value={phone} onChangeText={setPhone} />
          <T style={{ fontSize: 14, fontWeight: "700", marginTop: 6 }}>Code reçu</T>
          <Input
            accessibilityLabel="Code reçu"
            icon={<KeyRound size={18} color={colors.muted} />}
            placeholder="ABCD-EF12"
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="one-time-code"
            autoFocus={Boolean(prefill)}
            value={code}
            onChangeText={setCode}
          />
        </View>
        <Pressable
          onPress={() => {
            setError(null);
            if (!e164 || code.replace(/[^A-Za-z0-9]/g, "").length < 6) return setError("Renseignez votre numéro et le code reçu.");
            setStep("langue");
          }}
          accessibilityRole="button"
          style={({ pressed }) => [styles.gold, pressed && { opacity: 0.85 }]}
        >
          <T style={{ color: colors.night, fontSize: 18, fontWeight: "700" }}>Continuer</T>
          <ChevronRight size={22} color={colors.night} />
        </Pressable>
        <Pressable onPress={() => setPassword(true)} accessibilityRole="button" style={{ alignSelf: "center", padding: 14 }}>
          <T style={{ color: colors.onForestMuted, fontWeight: "700" }}>Je préfère un mot de passe</T>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.forest, paddingHorizontal: 22, alignItems: "center" },
  fary: { width: 150, height: 150 },
  title: { color: "#fff", fontSize: 26, fontWeight: "700", textAlign: "center" },
  sub: { color: colors.onForestMuted, fontSize: 15, fontWeight: "700", textAlign: "center", lineHeight: 21 },
  backDark: { alignSelf: "flex-start", width: 48, height: 48, borderRadius: 24, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  lockDark: { width: 64, height: 64, borderRadius: 22, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center", marginTop: 8 },
  badge: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  card: { backgroundColor: colors.canvas, borderRadius: 24, padding: 16, gap: 8, marginTop: 18 },
  gold: { marginTop: 18, height: 62, borderRadius: 22, backgroundColor: colors.gold, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  white: { marginTop: 16, height: 62, alignSelf: "stretch", borderRadius: 22, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  lang: { height: 76, borderRadius: 999, backgroundColor: colors.canvas, flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 14, borderWidth: 3, borderColor: "transparent" },
  langTag: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.forest, alignItems: "center", justifyContent: "center" },
});
