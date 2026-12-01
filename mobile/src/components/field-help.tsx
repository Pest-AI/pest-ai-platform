import { BookOpen } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

import { Card, T } from "@/components/ui";
import type { Suggestion } from "@/lib/field-guide";
import { colors, radius } from "@/theme";

/**
 * Aide de terrain (sans IA, sans réseau) : problèmes connus qui ressemblent à ce que l'agent a
 * vu, avec les premiers gestes sans produit. Toujours présentée comme une aide.
 */
export function FieldHelp({
  items,
  asked,
}: {
  items: Suggestion[];
  asked: boolean;
}) {
  if (!asked) return null;
  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <BookOpen size={20} color={colors.forest} />
        <T style={{ fontSize: 17, fontWeight: "700", flex: 1 }}>
          Aide de terrain
        </T>
      </View>
      <T style={{ color: colors.muted, fontSize: 13, lineHeight: 19 }}>
        D&apos;après les fiches PEST AI gardées sur le téléphone. Ce n&apos;est
        pas un diagnostic : l&apos;agronome confirme.
      </T>
      {items.length === 0 ? (
        <T style={{ lineHeight: 21 }}>
          Aucune fiche ne correspond à ce que vous avez coché. L&apos;agronome
          regardera les photos.
        </T>
      ) : (
        items.map((s, i) => (
          <View key={s.code} style={styles.item}>
            <T style={{ fontWeight: "700", fontSize: 16 }}>
              {i === 0 ? "Ressemble le plus à : " : "Ou : "}
              {s.name}
            </T>
            {s.nameWo ? (
              <T style={{ color: colors.muted }}>{s.nameWo}</T>
            ) : null}
            <T style={{ color: colors.muted, fontSize: 13 }}>
              {s.type}
              {s.atRisk ? " · période à risque" : ""} · vu :{" "}
              {s.matched.join(", ").toLowerCase()}
            </T>
            {s.signs ? (
              <T style={{ lineHeight: 20 }}>Signes : {s.signs}</T>
            ) : null}
            {s.distinguishing ? (
              <T style={{ lineHeight: 20, color: colors.muted }}>
                À distinguer : {s.distinguishing}
              </T>
            ) : null}
            {s.advice ? <T style={styles.advice}>{s.advice}</T> : null}
          </View>
        ))
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10, padding: 16 },
  head: { flexDirection: "row", alignItems: "center", gap: 8 },
  item: {
    gap: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  advice: {
    padding: 10,
    borderRadius: radius.md,
    backgroundColor: colors.brand50,
    color: colors.forest,
    fontWeight: "700",
    lineHeight: 20,
  },
});
