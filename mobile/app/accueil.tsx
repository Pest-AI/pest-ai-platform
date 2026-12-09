import { Redirect } from "expo-router";

import { AgentHome } from "@/components/agent-home";
import { ProducerHome } from "@/components/producer-home";
import { useSession } from "@/lib/session";

/** Accueil : l'agent a le sien (lot 19), le producteur aussi (lot 20A). */
export default function Home() {
  const { status, workspace } = useSession();
  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;
  return workspace === "personal" ? <ProducerHome /> : <AgentHome />;
}
