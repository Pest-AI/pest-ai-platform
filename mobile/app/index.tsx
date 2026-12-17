import { Redirect } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";

import { useSession } from "@/lib/session";
import { colors } from "@/theme";

/** Aiguillage au démarrage : connexion, choix de l'espace ou accueil. */
export default function Index() {
  const { status, workspace, me, chooseWorkspace } = useSession();
  // Lot 20A : un producteur sans organisation va droit dans son espace, sans écran de choix.
  const onlyPersonal = status === "signedIn" && !workspace && me != null && me.memberships.length === 0;
  useEffect(() => {
    if (onlyPersonal) void chooseWorkspace("personal");
  }, [onlyPersonal, chooseWorkspace]);

  if (status === "loading" || onlyPersonal) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface }}>
        <ActivityIndicator color={colors.forest} size="large" />
      </View>
    );
  }
  if (status === "signedOut") return <Redirect href="/connexion" />;
  return <Redirect href={workspace ? "/accueil" : "/espaces"} />;
}
