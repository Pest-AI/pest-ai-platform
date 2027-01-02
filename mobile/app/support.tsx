import * as Linking from "expo-linking";
import { Redirect, useRouter } from "expo-router";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, CircleHelp, Mail, MessageCircle, Phone, PhoneOutgoing, Search, TriangleAlert, X } from "lucide-react-native";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FieldArt, type FieldArtKind } from "@/components/home-art";
import { SupportArt } from "@/components/support-art";
import { T, fontFor } from "@/components/ui";
import { formColumn } from "@/lib/layout";
import { useSession } from "@/lib/session";
import { colors, shadow } from "@/theme";

/** Contacts officiels de PEST AI (mêmes que le site pestai.africa). */
const SUPPORT = {
  phoneDisplay: "+221 70 666 94 38",
  tel: "tel:+221706669438",
  whatsapp: "https://wa.me/221706669438?text=" + encodeURIComponent("Bonjour PEST AI, je suis agent de terrain et j'ai besoin d'aide sur l'application."),
  email: "contact@pestai.africa",
};

const GUIDES: { art: FieldArtKind; title: string; steps: string[] }[] = [
  {
    art: "units",
    title: "Enrôler une parcelle",
    steps: [
      "Touchez le bouton + de la barre du bas, puis « Parcelle ».",
      "Choisissez le producteur, puis relevez le contour en marchant le long de la limite (ou coin par coin).",
      "Renseignez le foncier, le sol et l'eau, puis les cultures prévues.",
      "À la fin, la parcelle reçoit son AgroID et son QR code : montrez-le ou partagez-le.",
    ],
  },
  {
    art: "route",
    title: "Bien relever un contour",
    steps: [
      "Attendez « Bonne précision » (quelques mètres) avant de commencer.",
      "Le marcheur sur la carte montre exactement où vous êtes.",
      "Revenez près du point de départ pour fermer le contour.",
    ],
  },
  {
    art: "visit",
    title: "Faire ma tournée",
    steps: [
      "L'accueil montre la prochaine visite et la suite de la tournée.",
      "« Démarrer la visite » ouvre la fiche à remplir sur place.",
      "La carte montre les parcelles à visiter, numérotées dans l'ordre.",
    ],
  },
  {
    art: "weather",
    title: "Travailler sans réseau",
    steps: [
      "Tout ce que vous saisissez est gardé sur le téléphone.",
      "Les saisies partent toutes seules au retour du réseau : suivez-les dans « Envois ».",
      "Ouvrez l'application une fois par jour avec du réseau pour mettre à jour parcelles et tournée.",
    ],
  },
  {
    art: "diag",
    title: "Demander un diagnostic",
    steps: [
      "Depuis la fiche d'une parcelle, touchez « Diagnostic ».",
      "Prenez des photos nettes de la plante malade, de près et de loin.",
      "La réponse de l'agronome arrive dans vos notifications.",
    ],
  },
];

const PROBLEM = "https://wa.me/221706669438?text=" + encodeURIComponent("Bonjour PEST AI, je signale un problème sur l'application terrain : ");

/** Enlève accents et casse, pour chercher dans les guides. */
const fold = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/**
 * Aide et support de l'agent (présentation du 02/01/2027, sur le modèle d'une page d'aide d'app
 * grand public) : illustration, « Comment pouvons-nous vous aider ? », une recherche dans les
 * guides, puis trois choix : nous contacter, guides rapides, signaler un problème.
 */
export default function SupportScreen() {
  const { status } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [section, setSection] = useState<"contact" | "guides" | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  if (status === "signedOut") return <Redirect href="/connexion" />;

  const q = fold(query.trim());
  const found = q ? GUIDES.filter((g) => fold([g.title, ...g.steps].join(" ")).includes(q)) : [];

  const guide = (g: (typeof GUIDES)[number]) => {
    const on = open === g.title || Boolean(q);
    return (
      <View key={g.title} style={styles.guide}>
        <Pressable onPress={() => setOpen(on && !q ? null : g.title)} accessibilityRole="button" accessibilityState={{ expanded: on }} style={styles.guideHead}>
          <View style={styles.art}>
            <FieldArt kind={g.art} size={28} />
          </View>
          <T style={{ flex: 1, fontSize: 16, fontWeight: "500" }}>{g.title}</T>
          {q ? null : on ? <ChevronUp size={20} color={colors.muted} /> : <ChevronDown size={20} color={colors.muted} />}
        </Pressable>
        {on ? (
          <View style={{ gap: 10, paddingTop: 2 }}>
            {g.steps.map((step, i) => (
              <View key={step} style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
                <View style={styles.num}>
                  <T style={{ color: colors.forest, fontSize: 13, fontWeight: "600" }}>{i + 1}</T>
                </View>
                <T style={{ flex: 1, fontSize: 15, lineHeight: 21 }}>{step}</T>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    );
  };

  const options: { key: "contact" | "guides" | "problem"; Icon: typeof Phone; label: string }[] = [
    { key: "contact", Icon: PhoneOutgoing, label: "Nous contacter" },
    { key: "guides", Icon: CircleHelp, label: "Guides rapides" },
    { key: "problem", Icon: TriangleAlert, label: "Signaler un problème" },
  ];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.canvas }} contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32 }} keyboardShouldPersistTaps="handled">
      <View style={[formColumn, { paddingHorizontal: 20, gap: 18 }]}>
        <View style={{ flexDirection: "row" }}>
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/accueil"))} accessibilityRole="button" accessibilityLabel="Retour" style={({ pressed }) => [styles.back, pressed && { opacity: 0.8 }]}>
            <ChevronLeft size={24} color={colors.night} strokeWidth={2.2} />
          </Pressable>
        </View>
        <View style={{ alignItems: "center" }}>
          <SupportArt width={300} />
        </View>
        <View style={{ alignItems: "center", gap: 6 }}>
          <T accessibilityRole="header" style={{ textAlign: "center", lineHeight: 34 }}>
            <T style={{ fontSize: 28, fontWeight: "600", color: colors.forest }}>Comment pouvons-nous{"\n"}</T>
            <T style={{ fontSize: 30, fontWeight: "600", color: colors.night }}>vous aider ?</T>
          </T>
          <T style={{ fontSize: 15.5, color: colors.muted, textAlign: "center" }}>Cherchez une réponse ou choisissez une option.</T>
        </View>

        <View style={styles.search}>
          <Search size={20} color={colors.muted} strokeWidth={2} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Rechercher dans les guides…"
            placeholderTextColor={colors.muted}
            accessibilityLabel="Rechercher dans les guides"
            style={styles.searchInput}
            returnKeyType="search"
          />
          {query ? (
            <Pressable onPress={() => setQuery("")} accessibilityRole="button" accessibilityLabel="Effacer la recherche" hitSlop={8}>
              <X size={20} color={colors.muted} strokeWidth={2} />
            </Pressable>
          ) : null}
        </View>

        {q ? (
          <View style={{ gap: 12 }}>
            <T style={{ color: colors.muted, fontSize: 14, paddingHorizontal: 4 }}>{found.length ? `${found.length} guide${found.length > 1 ? "s" : ""}` : "Aucun guide ne correspond. Écrivez-nous, l'équipe vous répond."}</T>
            {found.map(guide)}
          </View>
        ) : (
          <View>
            {options.map((o, i) => {
              const on = section === o.key;
              return (
                <View key={o.key} style={i > 0 && styles.dashed}>
                  <Pressable
                    onPress={() => (o.key === "problem" ? void Linking.openURL(PROBLEM) : setSection(on ? null : o.key))}
                    accessibilityRole="button"
                    accessibilityState={o.key === "problem" ? undefined : { expanded: on }}
                    style={({ pressed }) => [styles.option, pressed && { opacity: 0.8 }]}
                  >
                    <View style={styles.optionIcon}>
                      <o.Icon size={24} color={colors.forest} strokeWidth={1.9} />
                    </View>
                    <T style={{ flex: 1, fontSize: 17.5, color: colors.night }}>{o.label}</T>
                    {on ? <ChevronUp size={22} color={colors.forest} strokeWidth={2.2} /> : <ChevronRight size={22} color={colors.forest} strokeWidth={2.2} />}
                  </Pressable>
                  {on && o.key === "contact" ? (
                    <View style={{ gap: 10, paddingBottom: 18 }}>
                      <Contact Icon={MessageCircle} label="WhatsApp" value={SUPPORT.phoneDisplay} onPress={() => void Linking.openURL(SUPPORT.whatsapp)} primary />
                      <Contact Icon={Phone} label="Appeler" value={SUPPORT.phoneDisplay} onPress={() => void Linking.openURL(SUPPORT.tel)} />
                      <Contact Icon={Mail} label="E-mail" value={SUPPORT.email} onPress={() => void Linking.openURL(`mailto:${SUPPORT.email}?subject=${encodeURIComponent("Aide application terrain")}`)} />
                    </View>
                  ) : null}
                  {on && o.key === "guides" ? <View style={{ gap: 10, paddingBottom: 18 }}>{GUIDES.map(guide)}</View> : null}
                </View>
              );
            })}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

function Contact({ Icon, label, value, onPress, primary }: { Icon: typeof Phone; label: string; value: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label} : ${value}`} style={({ pressed }) => [styles.contact, primary && { backgroundColor: colors.forest }, pressed && { opacity: 0.85 }]}>
      <View style={[styles.contactIcon, primary && { backgroundColor: "rgba(255,255,255,0.16)" }]}>
        <Icon size={20} color={primary ? "#fff" : colors.forest} />
      </View>
      <View style={{ flex: 1 }}>
        <T style={{ fontSize: 15, fontWeight: "600", color: primary ? "#fff" : colors.ink }}>{label}</T>
        <T style={{ fontSize: 14, color: primary ? colors.onForestMuted : colors.muted }}>{value}</T>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  back: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  search: { flexDirection: "row", alignItems: "center", gap: 10, height: 58, borderRadius: 29, backgroundColor: colors.surface, paddingHorizontal: 20 },
  searchInput: { flex: 1, fontSize: 16, color: colors.ink, height: 56, ...fontFor() },
  option: { flexDirection: "row", alignItems: "center", gap: 16, minHeight: 84 },
  optionIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  dashed: { borderTopWidth: 1.5, borderTopColor: colors.line, borderStyle: "dashed" },
  guide: { backgroundColor: colors.canvas, borderRadius: 22, padding: 14, gap: 10, borderWidth: 1, borderColor: colors.line },
  guideHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  art: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  num: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center", marginTop: 1 },
  contact: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 18, backgroundColor: colors.brand50, padding: 12 },
  contactIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center" },
});
