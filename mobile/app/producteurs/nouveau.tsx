import { Redirect, useRouter } from "expo-router";
import { ArrowLeft, CloudUpload, Link2, UserPlus } from "lucide-react-native";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PhoneInput } from "@/components/phone-input";
import { SmsConsentCheck } from "@/components/sms-consent";
import { Alert, Button, Card, Input, T } from "@/components/ui";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { LANGUAGE_LABELS, SEX_LABELS } from "@/lib/labels";
import { DEFAULT_COUNTRY, toInternationalPhone } from "@/lib/phone";
import { submit as submitOp } from "@/lib/outbox";
import { useSession } from "@/lib/session";
import { formColumn } from "@/lib/layout";
import { colors, radius } from "@/theme";

type Candidate = {
  id: string;
  display_name: string;
  locality: string;
  phone_hint: string;
  in_organization: boolean;
  can_attach: boolean;
};

function Choice({ options, value, onChange }: { options: [string, string][]; value: string; onChange: (v: string) => void }) {
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      {options.map(([v, label]) => (
        <Pressable
          key={v}
          onPress={() => onChange(v)}
          accessibilityRole="radio"
          accessibilityState={{ checked: value === v }}
          style={[styles.choice, value === v && styles.choiceOn]}
        >
          <T style={{ fontSize: 15, fontWeight: value === v ? "700" : "400", color: value === v ? colors.forest : colors.ink }}>{label}</T>
        </Pressable>
      ))}
    </View>
  );
}

/**
 * Enrôlement d'un producteur par l'agent (cas A : rattaché à l'organisation de l'espace).
 * Doublon probable (D-28) : l'agent choisit de rattacher la fiche existante ou de créer quand même.
 */
export default function NewProducerScreen() {
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [sex, setSex] = useState("unspecified");
  const [year, setYear] = useState("");
  const [locality, setLocality] = useState("");
  const [country, setCountry] = useState(DEFAULT_COUNTRY);
  const [phone, setPhone] = useState("");
  const [membership, setMembership] = useState("");
  const [proposed, setProposed] = useState<string | null>(null);
  const [household, setHousehold] = useState("");
  const [section, setSection] = useState("");
  const [workers, setWorkers] = useState("");
  const [language, setLanguage] = useState("fr");
  const [smsConsent, setSmsConsent] = useState(false);
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [queued, setQueued] = useState<{ id: string; name: string } | null>(null);

  // Numéro d'adhérent proposé (attribué à l'enregistrement si le champ reste vide).
  useEffect(() => {
    if (!workspace) return;
    api
      .request<{ proposed: string }>("/api/v1/producers/membership-number/", { workspace })
      .then((d) => setProposed(d.proposed))
      .catch(() => setProposed(null));
  }, [workspace]);

  if (status !== "signedIn") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  async function fail(e: unknown) {
    if (e instanceof SessionExpiredError) return expire();
    if (e instanceof NetworkError) return setError("Cette action demande le réseau. Réessayez dès qu'il revient.");
    if (e instanceof ApiError && e.status === 403) return setError("Votre rôle ne permet pas d'enregistrer un producteur.");
    setError(e instanceof ApiError ? e.message : "Une erreur est survenue.");
  }

  async function submit(confirmNew = false) {
    setError(null);
    if (!first.trim() || !last.trim()) return setError("Indiquez le prénom et le nom.");
    const birthYear = year.trim() ? Number(year) : null;
    if (birthYear !== null && (!Number.isInteger(birthYear) || birthYear < 1900 || birthYear > new Date().getFullYear())) {
      return setError("Année de naissance invalide (ex. 1985).");
    }
    const size = household.trim() ? Number(household) : null;
    const active = workers.trim() ? Number(workers) : null;
    if (size !== null && (!Number.isInteger(size) || size < 1 || size > 200)) return setError("Taille du ménage invalide.");
    if (active !== null && (!Number.isInteger(active) || active < 0 || active > 200)) return setError("Nombre d'actifs invalide.");
    if (size !== null && active !== null && active > size) return setError("Pas plus d'actifs que de personnes dans le ménage.");
    setBusy(true);
    try {
      const sent = await submitOp(api, {
        workspace: workspace as string,
        entity_type: "producer",
        params: {},
        label: [`${first.trim()} ${last.trim()}`, locality.trim()].filter(Boolean).join(" · "),
        payload: {
          first_name: first.trim(),
          last_name: last.trim(),
          sex,
          birth_year: birthYear,
          locality_text: locality.trim(),
          preferred_language: language,
          phone_number: phone.trim() ? toInternationalPhone(phone, country) : "",
          sms_consent: Boolean(phone.trim()) && smsConsent,
          relationship_type: "member",
          membership_number: membership.trim(),
          section: section.trim(),
          household_size: size,
          household_farm_workers: active,
          confirm_new: confirmNew,
        },
      });
      if (sent.kind === "applied") router.replace({ pathname: "/producteurs/[id]", params: { id: sent.id, nouveau: "1" } });
      else setQueued({ id: `@op:${sent.op.id}`, name: `${first.trim()} ${last.trim()}` });
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setCandidates(((e.body as { candidates?: Candidate[] }) ?? {}).candidates ?? []);
      } else {
        await fail(e);
      }
    } finally {
      setBusy(false);
    }
  }

  async function attach(candidate: Candidate) {
    setBusy(true);
    setError(null);
    try {
      await api.request("/api/v1/producers/attach/", {
        method: "POST",
        workspace,
        body: { producer_id: candidate.id, relationship_type: "member", membership_number: membership.trim() },
      });
      router.replace({ pathname: "/producteurs/[id]", params: { id: candidate.id } });
    } catch (e) {
      await fail(e);
    } finally {
      setBusy(false);
    }
  }

  if (queued) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.canvas, padding: 24, paddingTop: insets.top + 48, gap: 14 }}>
        <View style={{ alignSelf: "center", width: 72, height: 72, borderRadius: 36, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" }}>
          <CloudUpload size={34} color={colors.forest} />
        </View>
        <T style={{ fontSize: 22, fontWeight: "700", textAlign: "center" }}>{queued.name} gardé sur le téléphone</T>
        <T style={{ color: colors.muted, textAlign: "center", lineHeight: 20 }}>
          Pas de réseau : la fiche partira toute seule au retour du réseau. Son identifiant PEST AI et son numéro d&apos;adhérent
          seront attribués à l&apos;envoi. Vous pouvez déjà enrôler ses parcelles.
        </T>
        <Button
          label="Enrôler une parcelle pour lui"
          onPress={() => router.replace({ pathname: "/parcelles/nouvelle", params: { producteur: queued.id } })}
        />
        <Button label="Voir les envois" variant="secondary" onPress={() => router.replace("/envois")} />
        <Button label="Retour" variant="secondary" onPress={() => router.back()} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[formColumn, { backgroundColor: colors.surface, paddingTop: insets.top + 8, paddingHorizontal: 18, paddingBottom: insets.bottom + 28, gap: 14 }]}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Retour" hitSlop={10} style={{ padding: 4 }}>
            <ArrowLeft size={24} color={colors.ink} />
          </Pressable>
          <T style={{ fontSize: 22, fontWeight: "700" }} accessibilityRole="header">
            Nouveau producteur
          </T>
        </View>

        {error ? <Alert>{error}</Alert> : null}

        {candidates ? (
          <Card style={{ gap: 12 }}>
            <T style={{ fontSize: 16, fontWeight: "700" }}>Ce producteur existe peut-être déjà</T>
            <T style={{ color: colors.muted, lineHeight: 20 }}>
              Même téléphone, ou même nom dans la même localité. Vérifiez avec lui avant de créer une nouvelle fiche.
            </T>
            {candidates.map((c) => (
              <View key={c.id} style={styles.candidate}>
                <View style={{ flex: 1 }}>
                  <T style={{ fontWeight: "700" }}>{c.display_name}</T>
                  <T style={{ color: colors.muted, fontSize: 13 }}>
                    {[c.locality, c.phone_hint ? `tél. …${c.phone_hint}` : ""].filter(Boolean).join(" · ") || "Localité non renseignée"}
                  </T>
                </View>
                {c.in_organization ? (
                  <T style={{ color: colors.success, fontSize: 13, fontWeight: "700" }}>Déjà chez vous</T>
                ) : c.can_attach ? (
                  <Button label="Rattacher" variant="secondary" icon={<Link2 size={16} color={colors.forest} />} onPress={() => attach(c)} loading={busy} />
                ) : null}
              </View>
            ))}
            <Button label="Ce n'est pas lui : créer une nouvelle fiche" variant="secondary" onPress={() => submit(true)} loading={busy} />
          </Card>
        ) : null}

        <Card style={{ gap: 14 }}>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1, gap: 6 }}>
              <T style={styles.label}>Prénom</T>
              <Input accessibilityLabel="Prénom" value={first} onChangeText={setFirst} autoCapitalize="words" />
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <T style={styles.label}>Nom</T>
              <Input accessibilityLabel="Nom" value={last} onChangeText={setLast} autoCapitalize="words" />
            </View>
          </View>
          <View style={{ gap: 6 }}>
            <T style={styles.label}>Sexe</T>
            <Choice options={Object.entries(SEX_LABELS)} value={sex} onChange={setSex} />
          </View>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1, gap: 6 }}>
              <T style={styles.label}>Année de naissance</T>
              <Input accessibilityLabel="Année de naissance" value={year} onChangeText={setYear} keyboardType="number-pad" maxLength={4} placeholder="ex. 1985" />
            </View>
            <View style={{ flex: 1.3, gap: 6 }}>
              <T style={styles.label}>Village</T>
              <Input accessibilityLabel="Village ou localité" value={locality} onChangeText={setLocality} placeholder="ex. Guédé" />
            </View>
          </View>
          <View style={{ gap: 6 }}>
            <T style={styles.label}>Téléphone (facultatif)</T>
            <PhoneInput country={country} onCountryChange={setCountry} value={phone} onChangeText={setPhone} />
            {phone.trim() ? <SmsConsentCheck value={smsConsent} onChange={setSmsConsent} name={first.trim() || undefined} /> : null}
          </View>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1, gap: 6 }}>
              <T style={styles.label}>Personnes du ménage</T>
              <Input accessibilityLabel="Personnes du ménage" value={household} onChangeText={setHousehold} keyboardType="number-pad" maxLength={3} placeholder="Facultatif" />
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <T style={styles.label}>Dont actifs aux champs</T>
              <Input accessibilityLabel="Actifs aux champs" value={workers} onChangeText={setWorkers} keyboardType="number-pad" maxLength={3} placeholder="Facultatif" />
            </View>
          </View>
          <View style={{ gap: 6 }}>
            <T style={styles.label}>Section ou groupement (facultatif)</T>
            <Input accessibilityLabel="Section ou groupement" placeholder="ex. Section de Guédé-Chantier" value={section} onChangeText={setSection} />
          </View>
          <View style={{ gap: 6 }}>
            <T style={styles.label}>N° d&apos;adhérent</T>
            <Input
              accessibilityLabel="Numéro d'adhérent"
              value={membership}
              onChangeText={setMembership}
              autoCapitalize="characters"
              placeholder={proposed ? `Auto : ${proposed}` : "Attribué automatiquement"}
            />
            <T style={{ color: colors.muted, fontSize: 13 }}>
              Laissez vide pour le numéro suivant, ou saisissez celui de sa carte de membre.
            </T>
          </View>
          <View style={{ gap: 6 }}>
            <T style={styles.label}>Langue préférée</T>
            <Choice options={Object.entries(LANGUAGE_LABELS)} value={language} onChange={setLanguage} />
          </View>
        </Card>

        {!candidates ? (
          <Button label="Enregistrer le producteur" icon={<UserPlus size={18} color="#fff" />} loading={busy} onPress={() => submit(false)} />
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: "700" },
  choice: {
    flex: 1,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.canvas,
  },
  choiceOn: { borderColor: colors.forest, backgroundColor: colors.brand50 },
  candidate: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.line },
});
