import * as Linking from "expo-linking";
import { Redirect, useRouter } from "expo-router";
import { ChevronDown, ChevronUp, Mail, MessageCircle, Phone } from "lucide-react-native";
import { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BandTitle, GreenBand } from "@/components/agent-ui";
import { FieldArt, type FieldArtKind } from "@/components/home-art";
import { CardHead, SheetCard } from "@/components/sheet-ui";
import { T } from "@/components/ui";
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

/** Aide et support de l'agent : guides courts et contacts de PEST AI. */
export default function SupportScreen() {
  const { status } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState<string | null>(GUIDES[0]?.title ?? null);

  if (status === "signedOut") return <Redirect href="/connexion" />;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.surface }} contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
      <GreenBand bottom={60}>
        <View style={[formColumn, { width: "100%" }]}>
          <BandTitle title="Aide et support" subtitle="Guides et contacts PEST AI" onBack={() => (router.canGoBack() ? router.back() : router.replace("/accueil"))} />
        </View>
      </GreenBand>
      <View style={[formColumn, { paddingHorizontal: 20, marginTop: -40, gap: 16 }]}>
        <View style={styles.hello}>
          <Image source={require("../assets/brand/fary.png")} style={{ width: 72, height: 72 }} resizeMode="contain" accessibilityLabel="Fary, la mascotte PEST AI" />
          <View style={{ flex: 1, gap: 2 }}>
            <T style={{ fontSize: 18, fontWeight: "600" }}>Besoin d&apos;un coup de main ?</T>
            <T style={{ fontSize: 14, color: colors.muted, lineHeight: 20 }}>Les réponses rapides sont ici. Sinon, l&apos;équipe PEST AI vous répond.</T>
          </View>
        </View>

        <SheetCard>
          <CardHead art="notes" title="Contacter PEST AI" hint="L'équipe vous répond au plus vite" />
          <View style={{ gap: 10 }}>
            <Contact Icon={MessageCircle} label="WhatsApp" value={SUPPORT.phoneDisplay} onPress={() => void Linking.openURL(SUPPORT.whatsapp)} primary />
            <Contact Icon={Phone} label="Appeler" value={SUPPORT.phoneDisplay} onPress={() => void Linking.openURL(SUPPORT.tel)} />
            <Contact Icon={Mail} label="E-mail" value={SUPPORT.email} onPress={() => void Linking.openURL(`mailto:${SUPPORT.email}?subject=${encodeURIComponent("Aide application terrain")}`)} />
          </View>
        </SheetCard>

        <T style={styles.h2}>Guides rapides</T>
        {GUIDES.map((g) => {
          const on = open === g.title;
          return (
            <View key={g.title} style={styles.guide}>
              <Pressable onPress={() => setOpen(on ? null : g.title)} accessibilityRole="button" accessibilityState={{ expanded: on }} style={styles.guideHead}>
                <View style={styles.art}>
                  <FieldArt kind={g.art} size={30} />
                </View>
                <T style={{ flex: 1, fontSize: 16, fontWeight: "600" }}>{g.title}</T>
                {on ? <ChevronUp size={20} color={colors.muted} /> : <ChevronDown size={20} color={colors.muted} />}
              </Pressable>
              {on ? (
                <View style={{ gap: 10, paddingTop: 4 }}>
                  {g.steps.map((step, i) => (
                    <View key={step} style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
                      <View style={styles.num}>
                        <T style={{ color: colors.forest, fontSize: 13, fontWeight: "700" }}>{i + 1}</T>
                      </View>
                      <T style={{ flex: 1, fontSize: 15, lineHeight: 21 }}>{step}</T>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          );
        })}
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
  hello: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.canvas, borderRadius: 24, padding: 14, ...shadow.card },
  h2: { fontSize: 21, fontWeight: "500", marginTop: 4 },
  guide: { backgroundColor: colors.canvas, borderRadius: 22, padding: 14, gap: 10, ...shadow.card },
  guideHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  art: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  num: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center", marginTop: 1 },
  contact: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 18, backgroundColor: colors.brand50, padding: 12 },
  contactIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center" },
});
