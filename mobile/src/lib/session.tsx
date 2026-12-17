/**
 * Session de l'app : compte connecté, espace actif, connexion / déconnexion.
 *
 * - Démarrage immédiat : le profil gardé sur le téléphone ouvre l'app tout de suite ; il est
 *   rafraîchi en arrière-plan (le serveur peut mettre jusqu'à une minute à répondre).
 * - Serveur lent ou réseau coupé : la session est gardée, l'app réessaie seule (toutes les
 *   20 secondes, et dès le retour du réseau).
 * - Seule une session refusée par l'API ramène à l'écran de connexion.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type * as React from "react";

import { Platform } from "react-native";

import { NetworkError, SessionExpiredError } from "./api";
import { api } from "./client";
import { localStore } from "./local-db";
import { rememberAccount } from "./pin";
import { setOwner } from "./outbox";
import { clearParcelCache } from "./parcel-cache";
import { onServiceClosed } from "./service-closed";
import type { Me } from "./types";

type Status = "loading" | "signedOut" | "signedIn";

type SessionValue = {
  status: Status;
  me: Me | null;
  workspace: string | null;
  /** Dernière erreur réseau au démarrage (session gardée, données non rafraîchies). */
  offline: boolean;
  signIn: (phone: string, password: string) => Promise<void>;
  /** Lot 19G : connexion par numéro et code PIN. */
  signInWithPin: (phone: string, pin: string) => Promise<void>;
  signOut: () => Promise<void>;
  chooseWorkspace: (workspace: string | null) => Promise<void>;
  reload: () => Promise<void>;
  /** À appeler quand un écran reçoit SessionExpiredError. */
  expire: () => Promise<void>;
};

const SessionContext = createContext<SessionValue | null>(null);

/** Profil gardé sur le téléphone, pour ouvrir l'app sans attendre le serveur. */
const profileStore = localStore("pestai-session");
const PROFILE_KEY = "me";
const RETRY_MS = 20_000;

async function savedProfile(): Promise<Me | null> {
  try {
    const raw = await profileStore.get(PROFILE_KEY);
    return raw ? (JSON.parse(raw) as Me) : null;
  } catch {
    return null;
  }
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [me, setMe] = useState<Me | null>(null);
  const [workspace, setWorkspace] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);

  const load = useCallback(async () => {
    if (!(await api.hasSession())) {
      setStatus("signedOut");
      return;
    }
    // Ouverture immédiate avec le profil gardé, sans attendre le serveur.
    const cached = await savedProfile();
    if (cached) {
      await setOwner(cached.id);
      setMe((current) => current ?? cached);
      const saved = await api.getWorkspace();
      setWorkspace((current) => current ?? saved);
      setStatus("signedIn");
    }
    try {
      const profile = await api.request<Me>("/api/v1/me/");
      await setOwner(profile.id); // saisies hors ligne rangées par compte
      await profileStore.set(PROFILE_KEY, JSON.stringify(profile)).catch(() => undefined);
      // Lot 19G : le clavier du code s'ouvre directement à la prochaine connexion.
      await rememberAccount({ phone: profile.phone_number, first: profile.first_name, last: profile.last_name, hasPin: Boolean(profile.has_pin) });
      const saved = await api.getWorkspace();
      // Espace producteur (lot 7) : « personal » est gardé ; l'API refuse s'il n'y a plus de profil.
      const stillMember =
        saved === "personal" || profile.memberships.some((m) => m.workspace === saved && m.status === "active");
      setMe(profile);
      setWorkspace(stillMember ? saved : null);
      setOffline(false);
      setStatus("signedIn");
    } catch (error) {
      if (error instanceof SessionExpiredError) {
        await profileStore.remove(PROFILE_KEY).catch(() => undefined);
        setMe(null);
        setStatus("signedOut");
      } else if (error instanceof NetworkError) {
        // Serveur lent ou hors ligne : on garde la session et l'espace choisi (données locales).
        setWorkspace(await api.getWorkspace());
        setOffline(true);
        setStatus("signedIn");
      } else {
        throw error;
      }
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Lot 21C : app du producteur fermée par le contrat, session déjà effacée par le client API.
  useEffect(
    () =>
      onServiceClosed(() => {
        void profileStore.remove(PROFILE_KEY).catch(() => undefined);
        void clearParcelCache();
        setMe(null);
        setWorkspace(null);
        setStatus("signedOut");
      }),
    [],
  );

  // Profil pas encore rafraîchi (serveur qui démarre, réseau coupé) : nouvel essai régulier,
  // et tout de suite au retour du réseau.
  useEffect(() => {
    if (!offline || status !== "signedIn") return;
    const timer = setInterval(() => void load(), RETRY_MS);
    const online = () => void load();
    if (Platform.OS === "web" && typeof window !== "undefined") window.addEventListener("online", online);
    return () => {
      clearInterval(timer);
      if (Platform.OS === "web" && typeof window !== "undefined") window.removeEventListener("online", online);
    };
  }, [offline, status, load]);

  const value = useMemo<SessionValue>(
    () => ({
      status,
      me,
      workspace,
      offline,
      reload: load,
      async signIn(phone, password) {
        await api.login(phone, password);
        await load();
      },
      async signInWithPin(phone, pin) {
        await api.loginWithPin(phone, pin);
        await load();
      },
      async signOut() {
        await api.logout();
        await profileStore.remove(PROFILE_KEY).catch(() => undefined);
        await clearParcelCache();
        setMe(null);
        setWorkspace(null);
        setStatus("signedOut");
      },
      async chooseWorkspace(next) {
        if (next) await api.setWorkspace(next);
        setWorkspace(next);
      },
      async expire() {
        await api.clearSession();
        await profileStore.remove(PROFILE_KEY).catch(() => undefined);
        await clearParcelCache();
        setMe(null);
        setWorkspace(null);
        setStatus("signedOut");
      },
    }),
    [status, me, workspace, offline, load],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession doit être utilisé dans SessionProvider.");
  return value;
}
