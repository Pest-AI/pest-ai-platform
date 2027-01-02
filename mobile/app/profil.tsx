import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { ChevronRight, LogOut } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HeroCard, PageHeader } from "@/components/producer-ui";
import { FieldArt, type FieldArtKind } from "@/components/home-art";
import { T } from "@/components/ui";
import { api } from "@/lib/client";
import { confirmLogout } from "@/lib/confirm";
import { formColumn } from "@/lib/layout";
import { cachedGet } from "@/lib/offline-cache";
import { roleLabel } from "@/lib/labels";
import { initials } from "@/lib/pin";
import { LANG_LABEL, type ProducerLang, producerLang, setProducerLang } from "@/lib/producer-lang";
import type { components } from "@/lib/schema";
import { useSession } from "@/lib/session";
import { colors, shadow, radius } from "@/theme";

type ContactOrg = components["schemas"]["ContactOrg"];

const pretty = (e164: string) => {
  const m = /^\+221(\d{2})(\d{3})(\d{2})(\d{2})$/.exec(e164);
  return m ? `+221 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : e164;
};

/**
 * Profil (lot 20A, maquette « Profil »). Producteur : langue, code PIN, son agent (appel direct),
 * sa coopérative, sa carte AgroID, déconnexion. Agent ou gérant (espace d'une organisation,
 * 02/01/2027) : langue, organisation et rôle, sécurité (code PIN et mot de passe), espaces, aide.
 */
export default function ProfileScreen() {
  const { status, me, workspace, signOut } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [lang, setLang] = useState<ProducerLang>("fr");
  const [orgs, setOrgs] = useState<ContactOrg[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      void producerLang(me?.preferred_language).then(setLang);
      if (workspace === "personal")
        void cachedGet<ContactOrg[]>(api, "/api/v1/me/contacts/", { workspace })
          .then((r) => setOrgs(r.data))
          .catch(() => setOrgs([]));
    }, [me?.preferred_language, workspace]),
  );

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!me) return null;

  const agent = orgs?.flatMap((o) => o.agents)[0];
  const coop = orgs?.[0];
  const others = me.memberships.length > 0;
  // Espace d'une organisation : le profil de l'agent (ou du gérant), pas celui d'un producteur.
  const staff = workspace !== "personal";
  const membership = me.memberships.find((m) => m.workspace === workspace);
  const spaces = me.memberships.filter((m) => m.status === "active").length;

  const language = {
    art: "language" as FieldArtKind,
    label: "Langue",
    pill: LANG_LABEL[lang],
    onPress: () => {
      const next: ProducerLang = lang === "wo" ? "fr" : "wo";
      setLang(next);
      void setProducerLang(api, next);
    },
  };
  const rows: { art: FieldArtKind; label: string; value?: string; pill?: string; onPress: () => void; hidden?: boolean; plain?: boolean }[] = staff
    ? [
        language,
        { art: "units", label: "Mon organisation", value: membership?.organization_name ?? "—", onPress: () => router.push("/espaces") },
        { art: "farmer", label: "Mon rôle", value: membership ? roleLabel(membership.roles ?? []) : "—", onPress: () => undefined, plain: true },
        { art: "shield", label: "Sécurité", value: "Code PIN, mot de passe", onPress: () => router.push("/code-pin") },
        { art: "place", label: spaces > 1 ? "Changer d'espace" : "Mes espaces", onPress: () => router.push("/espaces") },
        { art: "call", label: "Aide et support", onPress: () => router.push("/support") },
      ]
    : [
        language,
        { art: "shield", label: me.has_pin ? "Mon code PIN" : "Choisir mon code PIN", onPress: () => router.push({ pathname: "/code-pin", params: { from: "espaces" } }) },
        {
          art: "farmer",
          label: "Mon agent",
          value: agent ? agent.name.split(" ")[0] : orgs ? "Aucun pour l'instant" : "…",
          onPress: () => agent?.phone && void Linking.openURL(`tel:${agent.phone}`),
        },
        { art: "units", label: "Ma coopérative", value: coop?.name ?? (orgs ? "—" : "…"), onPress: () => undefined, plain: true },
        { art: "idcard", label: "Ma carte AgroID", onPress: () => router.push("/ma-carte") },
        { art: "place", label: "Changer d'espace", onPress: () => router.push("/espaces"), hidden: !others },
      ];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.surface }} contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}>
      <PageHeader title="Mon profil" right={null} />
      <View style={[formColumn, { paddingHorizontal: 18 }]}>
        <HeroCard style={{ alignItems: "center", gap: 6 }}>
          <View style={styles.avatar}>
            <T style={{ fontSize: 34, fontWeight: "500", color: colors.night }}>{initials(me.first_name, me.last_name)}</T>
          </View>
          <T style={{ color: "#fff", fontSize: 24, fontWeight: "500", marginTop: 8 }} accessibilityRole="header">
            {`${me.first_name} ${me.last_name}`.trim()}
          </T>
          <T style={{ color: colors.onForestMuted, fontSize: 15 }}>{pretty(me.phone_number)}</T>
          {staff && membership ? (
            <View style={styles.org}>
              <T style={{ color: colors.night, fontSize: 13.5, fontWeight: "600" }} numberOfLines={1}>
                {[membership.organization_name, roleLabel(membership.roles ?? [])].filter(Boolean).join(" · ")}
              </T>
            </View>
          ) : null}
        </HeroCard>
      </View>

      <View style={[formColumn, { paddingHorizontal: 18, marginTop: 14, gap: 14 }]}>
        <View style={styles.list}>
          {rows
            .filter((r) => !r.hidden)
            .map((r, i) => (
              <Pressable
                key={r.label}
                onPress={r.onPress}
                disabled={r.plain}
                accessibilityRole={r.plain ? "text" : "button"}
                accessibilityLabel={[r.label, r.pill, r.value].filter(Boolean).join(" : ")}
                style={({ pressed }) => [styles.row, i > 0 && styles.sep, pressed && { opacity: 0.75 }]}
              >
                <View style={styles.icon}>
                  <FieldArt kind={r.art} size={30} />
                </View>
                <T style={{ flex: 1, fontSize: 16, fontWeight: "500" }}>{r.label}</T>
                {r.pill ? (
                  <View style={styles.pill}>
                    <T style={{ color: "#fff", fontWeight: "500" }}>{r.pill}</T>
                  </View>
                ) : r.value ? (
                  <T style={{ color: colors.muted, fontWeight: "500", maxWidth: 140 }} numberOfLines={1}>
                    {r.value}
                  </T>
                ) : null}
                {r.pill || r.plain ? null : <ChevronRight size={20} color={colors.muted} />}
              </Pressable>
            ))}
        </View>

        <Pressable onPress={() => confirmLogout(signOut)} accessibilityRole="button" style={({ pressed }) => [styles.logout, pressed && { opacity: 0.85 }]}>
          <View style={[styles.icon, { backgroundColor: colors.dangerBg }]}>
            <LogOut size={20} color={colors.danger} />
          </View>
          <T style={{ fontSize: 16, fontWeight: "500", color: colors.danger }}>Se déconnecter</T>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  band: { backgroundColor: colors.forest, borderBottomLeftRadius: radius.xxl, borderBottomRightRadius: radius.xxl, paddingHorizontal: 20, paddingBottom: 48 },
  avatar: { width: 96, height: 96, borderRadius: 48, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center", borderWidth: 6, borderColor: "rgba(232,170,23,0.3)" },
  list: { backgroundColor: colors.canvas, borderRadius: 28, paddingHorizontal: 14, ...shadow.card },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 72 },
  sep: { borderTopWidth: 1, borderTopColor: colors.line },
  icon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  org: { marginTop: 6, height: 30, paddingHorizontal: 14, borderRadius: 15, backgroundColor: colors.gold, justifyContent: "center", maxWidth: "100%" },
  pill: { height: 34, paddingHorizontal: 14, borderRadius: 999, backgroundColor: colors.forest, justifyContent: "center" },
  logout: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 72, borderRadius: 24, backgroundColor: colors.canvas, paddingHorizontal: 14, ...shadow.card },
});
