import { Image } from "expo-image";
import { Redirect, useRouter } from "expo-router";
import { ChevronRight, Eye, EyeOff, KeyRound, Lock, PencilLine, Smartphone, Ticket } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PhoneInput } from "@/components/phone-input";
import { PinDots, PinKeypad } from "@/components/pin-pad";
import { Alert, Button, Input, type InputRef, T } from "@/components/ui";
import { ApiError, DeviceRevokedError, NetworkError } from "@/lib/api";
import { takeRevocationNotice } from "@/lib/device-revocation";
import { takeServiceClosedNotice } from "@/lib/service-closed";
import { DEFAULT_COUNTRY, splitPhone, toInternationalPhone } from "@/lib/phone";
import { type KnownAccount, hasPasswordForPin, initials, keepPasswordForPin, lastAccount, maskPhone, takePasswordForPin } from "@/lib/pin";
import { useSession } from "@/lib/session";
import { formColumn } from "@/lib/layout";
import { colors, radius } from "@/theme";

/** Connexion : photo de terrain en haut, logo PEST AI, formulaire sur une feuille blanche. */
export default function LoginScreen() {
  const { status, signIn, signInWithPin, me } = useSession();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const router = useRouter();
  const [country, setCountry] = useState(DEFAULT_COUNTRY);
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef<InputRef>(null);
  // 2027 : le numéro d'abord, puis le code PIN, le mot de passe ou le code d'invitation.
  const [step, setStep] = useState<"phone" | "choose" | "password">("phone");
  const [known, setKnown] = useState<KnownAccount | null>(null);
  const [pinPhone, setPinPhone] = useState<string | null>(null);
  const [forgot, setForgot] = useState(false);
  const [pin, setPin] = useState("");

  useEffect(() => {
    void lastAccount().then((a) => {
      if (!a) return;
      setKnown(a);
      const { country: c, national } = splitPhone(a.phone);
      setCountry(c.iso);
      setPhone(national);
      if (a.hasPin) setPinPhone(a.phone);
      else setStep("password");
    });
  }, []);

  // Téléphone bloqué par PEST AI (lot 15) : on l'explique une fois, données déjà effacées.
  useEffect(() => {
    void takeRevocationNotice().then((revoked) => {
      if (revoked) setError(new DeviceRevokedError().message);
    });
    // Lot 21C : app du producteur absente du contrat de sa coopérative.
    void takeServiceClosedNotice().then((message) => {
      if (message) setError(message);
    });
  }, []);

  if (status === "signedIn") {
    // Connecté par mot de passe sans code PIN : on propose de le choisir tout de suite.
    if (me && !me.has_pin && hasPasswordForPin()) return <Redirect href="/code-pin" />;
    return <Redirect href="/" />;
  }

  async function submitPin(code: string) {
    if (!pinPhone) return;
    setError(null);
    setBusy(true);
    try {
      await signInWithPin(pinPhone, code);
    } catch (e) {
      setPin("");
      if (e instanceof NetworkError) setError("Pas de connexion au serveur. Vérifiez votre réseau et réessayez.");
      else if (e instanceof ApiError || e instanceof DeviceRevokedError) setError(e.message);
      else setError("Une erreur est survenue. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  if (pinPhone) {
    const same = known && known.phone === pinPhone;
    return (
      <View style={[styles.pinScreen, { paddingTop: insets.top + 36, paddingBottom: insets.bottom + 24 }]}>
        <View style={[formColumn, { flex: 1, width: "100%", alignItems: "center", gap: 10 }]}>
          <View style={styles.avatar}>
            <T style={{ fontSize: 30, fontWeight: "700", color: colors.night }}>{same ? initials(known.first, known.last) : "?"}</T>
          </View>
          {same ? <T style={{ color: "#fff", fontSize: 24, fontWeight: "700", marginTop: 6 }}>{`${known.first} ${known.last}`.trim()}</T> : null}
          <Pressable
            onPress={() => {
              setPinPhone(null);
              setForgot(false);
              setPin("");
              setError(null);
            }}
            accessibilityRole="button"
            accessibilityLabel="Changer de numéro"
            style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
          >
            <T style={{ color: colors.onForestMuted, fontSize: 15, fontWeight: "700" }}>{maskPhone(pinPhone)}</T>
            <PencilLine size={15} color={colors.onForestMuted} strokeWidth={2.2} />
          </Pressable>
          <T style={{ color: "#fff", fontSize: 17, fontWeight: "700", marginTop: 18 }} accessibilityRole="header">
            Mon code PIN
          </T>
          <View style={{ marginTop: 8 }}>
            <PinDots value={pin} error={Boolean(error)} dark />
          </View>
          <T style={{ minHeight: 40, color: "#FFB4A9", fontSize: 14, fontWeight: "700", textAlign: "center" }} accessibilityLiveRegion="assertive">
            {error ?? ""}
          </T>
          <View style={{ flex: 1 }} />
          <PinKeypad
            value={pin}
            onChange={(v) => {
              setPin(v);
              if (error) setError(null);
            }}
            onComplete={(v) => void submitPin(v)}
            disabled={busy}
            dark
          />
          {forgot ? (
            // Lot 20F : le producteur n'a pas de mot de passe ; son agent réinitialise son accès.
            <View style={styles.forgot} accessibilityLiveRegion="polite">
              <T style={{ color: "#fff", fontSize: 16, fontWeight: "700" }}>Code oublié ?</T>
              <T style={{ color: colors.onForestMuted, fontSize: 14, lineHeight: 20 }}>
                Appelez votre agent : il réinitialise votre accès et vous donne un nouveau code d&apos;activation. Vos champs et vos messages sont gardés.
              </T>
              <Pressable
                onPress={() => router.push(pinPhone ? `/activer?tel=${encodeURIComponent(pinPhone)}` : "/activer")}
                accessibilityRole="button"
                style={styles.forgotBtn}
              >
                <T style={{ color: colors.night, fontSize: 16, fontWeight: "700" }}>J&apos;ai un nouveau code</T>
              </Pressable>
              <Pressable
                onPress={() => {
                  setForgot(false);
                  setStep("password");
                  setPinPhone(null);
                  setPin("");
                  setError(null);
                }}
                accessibilityRole="button"
                style={{ padding: 8, alignSelf: "center" }}
              >
                <T style={{ color: colors.onForestMuted, fontSize: 14, fontWeight: "700" }}>Membre d&apos;équipe : se connecter avec le mot de passe</T>
              </Pressable>
            </View>
          ) : (
            <Pressable onPress={() => setForgot(true)} accessibilityRole="button" style={{ padding: 14, marginTop: 6 }}>
              <T style={{ color: colors.onForestMuted, fontSize: 15, fontWeight: "700" }}>Code oublié ?</T>
            </Pressable>
          )}
        </View>
      </View>
    );
  }

  /** Numéro saisi : sur son propre téléphone, l'app connaît le compte ; sinon l'agent choisit.
   * Le serveur ne dit jamais si un numéro a un compte (personne ne peut tester des numéros). */
  function continueWithPhone() {
    setError(null);
    const e164 = toInternationalPhone(phone, country);
    if (!e164) {
      setError("Renseignez votre numéro.");
      return;
    }
    if (known && known.phone === e164) {
      if (known.hasPin) return openPin(e164);
      return setStep("password");
    }
    setStep("choose");
  }

  function openPin(e164: string) {
    setError(null);
    setPin("");
    setPinPhone(e164);
  }

  async function submit() {
    setError(null);
    const e164 = toInternationalPhone(phone, country);
    if (!e164 || !password) {
      setError("Renseignez votre numéro et votre mot de passe.");
      return;
    }
    setBusy(true);
    try {
      keepPasswordForPin(password);
      await signIn(e164, password);
    } catch (e) {
      takePasswordForPin(); // connexion ratée : le mot de passe ne reste pas en mémoire
      if (e instanceof NetworkError) setError("Pas de connexion au serveur. Vérifiez votre réseau et réessayez.");
      else if (e instanceof ApiError || e instanceof DeviceRevokedError) setError(e.message);
      else setError("Une erreur est survenue. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  const heroHeight = Math.max(260, Math.round(height * 0.42));

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[formColumn, { flexGrow: 1, backgroundColor: colors.canvas }]}>
        <View style={{ height: heroHeight }}>
          <Image
            source={require("../assets/brand/connexion-champ.jpg")}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            contentPosition={{ left: "72%", top: "50%" }}
            accessibilityLabel="Agriculteur consultant la carte de ses parcelles sur une tablette"
          />
          <View style={[StyleSheet.absoluteFill, styles.heroShade]} />
          <View style={[styles.logoChip, { top: insets.top + 14 }]}>
            <Image source={require("../assets/brand/pest-ai-logo.png")} style={styles.logo} contentFit="contain" accessibilityLabel="PEST AI" />
          </View>
          <View style={styles.headline}>
            <T style={styles.headlineText}>
              Une agriculture plus <T style={[styles.headlineText, { color: colors.gold }]}>intelligente</T> pour l&apos;Afrique
            </T>
          </View>
        </View>

        <View style={[styles.sheet, { paddingBottom: insets.bottom + 24 }]}>
          {step === "phone" ? (
            <>
              <T style={styles.title} accessibilityRole="header">
                Connexion
              </T>
              <T style={styles.subtitle}>Entrez votre numéro de téléphone</T>
            </>
          ) : (
            <NumberChip
              phone={toInternationalPhone(phone, country) ?? phone}
              onEdit={() => {
                setStep("phone");
                setError(null);
                setPassword("");
              }}
            />
          )}

          {error ? (
            <View style={{ marginTop: 18 }}>
              <Alert>{error}</Alert>
            </View>
          ) : null}

          {step === "phone" ? (
            <View style={{ gap: 12, marginTop: 20 }}>
              <PhoneInput country={country} onCountryChange={setCountry} value={phone} onChangeText={setPhone} onSubmitEditing={continueWithPhone} />
              <Button label="Continuer" onPress={continueWithPhone} style={{ marginTop: 6 }} />
              <T style={styles.help}>Votre numéro sert d&apos;identifiant : le même que celui donné à votre organisation.</T>
            </View>
          ) : null}

          {step === "choose" ? (
            <View style={{ gap: 10, marginTop: 18 }}>
              <T style={styles.question} accessibilityRole="header">
                Comment voulez-vous entrer ?
              </T>
              <Choice Icon={KeyRound} title="Mon code PIN" hint="Vos 6 chiffres" onPress={() => openPin(toInternationalPhone(phone, country) ?? "")} />
              <Choice Icon={Lock} title="Mon mot de passe" hint="Membres d'équipe, ou pas encore de code PIN" onPress={() => setStep("password")} />
              <Choice
                Icon={Ticket}
                title="J'ai un code d'invitation"
                hint="Première connexion : le code reçu de votre organisation"
                gold
                onPress={() => router.push(`/activer?tel=${encodeURIComponent(toInternationalPhone(phone, country) ?? "")}`)}
              />
            </View>
          ) : null}

          {step === "password" ? (
            <View style={{ gap: 12, marginTop: 18 }}>
              <T style={styles.question} accessibilityRole="header">
                Mon mot de passe
              </T>
              <Input
                ref={passwordRef}
                accessibilityLabel="Mot de passe"
                icon={<Lock size={18} color={colors.muted} />}
                placeholder="Mot de passe"
                secureTextEntry={!showPassword}
                autoComplete="current-password"
                textContentType="password"
                autoFocus
                value={password}
                onChangeText={setPassword}
                returnKeyType="go"
                onSubmitEditing={submit}
                end={
                  <Pressable
                    onPress={() => setShowPassword((v) => !v)}
                    accessibilityRole="button"
                    accessibilityLabel={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                    hitSlop={10}
                    style={{ paddingHorizontal: 14 }}
                  >
                    {showPassword ? <EyeOff size={20} color={colors.muted} /> : <Eye size={20} color={colors.muted} />}
                  </Pressable>
                }
              />
              <Button label="Se connecter" loading={busy} onPress={submit} style={{ marginTop: 6 }} />
              <View style={styles.links}>
                <Pressable onPress={() => openPin(toInternationalPhone(phone, country) ?? "")} accessibilityRole="button" style={{ padding: 8 }}>
                  <T style={styles.link}>Utiliser mon code PIN</T>
                </Pressable>
                <Pressable onPress={() => router.push(`/activer?tel=${encodeURIComponent(toInternationalPhone(phone, country) ?? "")}`)} accessibilityRole="button" style={{ padding: 8 }}>
                  <T style={styles.link}>J&apos;ai un code d&apos;invitation</T>
                </Pressable>
              </View>
              <T style={styles.help}>Sans code PIN, vous en choisirez un juste après : plus rapide la prochaine fois.</T>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function NumberChip({ phone, onEdit }: { phone: string; onEdit: () => void }) {
  return (
    <Pressable onPress={onEdit} accessibilityRole="button" accessibilityLabel={`Numéro ${maskPhone(phone)}, changer`} style={styles.chip}>
      <View style={styles.chipIcon}>
        <Smartphone size={20} color={colors.forest} />
      </View>
      <View style={{ flex: 1 }}>
        <T style={{ fontSize: 13, color: colors.muted }}>Mon numéro</T>
        <T style={{ fontSize: 17, fontWeight: "700" }}>{maskPhone(phone)}</T>
      </View>
      <PencilLine size={18} color={colors.forest} />
    </Pressable>
  );
}

function Choice({ Icon, title, hint, onPress, gold }: { Icon: typeof Lock; title: string; hint: string; onPress: () => void; gold?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}. ${hint}`} style={({ pressed }) => [styles.choice, gold && styles.choiceGold, pressed && { opacity: 0.85 }]}>
      <View style={[styles.choiceIcon, gold && { backgroundColor: colors.gold }]}>
        <Icon size={24} color={gold ? colors.night : colors.forest} strokeWidth={2.1} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T style={{ fontSize: 17, fontWeight: "600" }}>{title}</T>
        <T style={{ fontSize: 13, color: colors.muted, marginTop: 2, lineHeight: 18 }}>{hint}</T>
      </View>
      <ChevronRight size={20} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  forgot: { alignSelf: "stretch", gap: 10, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.08)", padding: 16, marginTop: 8 },
  forgotBtn: { height: 52, borderRadius: 18, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  heroShade: { backgroundColor: "rgba(10,38,22,0.25)" },
  pinScreen: { flex: 1, backgroundColor: colors.forest, paddingHorizontal: 20, alignItems: "center" },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.gold,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 6,
    borderColor: "rgba(232,170,23,0.25)",
  },
  chip: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 20, backgroundColor: colors.surface, padding: 12 },
  chipIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  question: { fontSize: 20, fontWeight: "700" },
  help: { color: colors.muted, fontSize: 13, textAlign: "center", lineHeight: 18 },
  links: { flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap" },
  link: { color: colors.forest, fontSize: 14, fontWeight: "600" },
  choice: { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 22, backgroundColor: colors.canvas, borderWidth: 1.5, borderColor: colors.line, padding: 14 },
  choiceGold: { borderColor: colors.gold, backgroundColor: "#FFF8E6" },
  choiceIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  logoChip: {
    position: "absolute",
    left: 20,
    backgroundColor: "rgba(255,255,255,0.92)",
    borderRadius: 18,
    padding: 8,
  },
  logo: { width: 64, height: 74 },
  headline: { position: "absolute", left: 22, right: 22, bottom: 46 },
  headlineText: {
    color: "#fff",
    fontSize: 27,
    lineHeight: 33,
    fontWeight: "700",
    textShadowColor: "rgba(0,0,0,0.35)",
    textShadowRadius: 12,
  },
  sheet: {
    flex: 1,
    marginTop: -28,
    backgroundColor: colors.canvas,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: 22,
    paddingTop: 28,
  },
  title: { fontSize: 30, fontWeight: "700", textAlign: "center" },
  subtitle: { fontSize: 15, color: colors.muted, textAlign: "center", marginTop: 4 },
});
