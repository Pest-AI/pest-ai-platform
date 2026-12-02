/**
 * Alertes sur le téléphone (Web Push, lot 8) — PWA seulement.
 *
 * Le navigateur crée un abonnement propre à ce téléphone (adresse du service de notification
 * et clés de chiffrement), envoyé à l'API. Sur iPhone, il faut d'abord installer l'app sur
 * l'écran d'accueil (iOS 16.4 ou plus).
 */
import { Platform } from "react-native";

import type { ApiClient } from "@/lib/api";
import { isStandalone } from "@/lib/pwa";

export type PushState =
  | "unsupported" // navigateur sans notifications, app native
  | "install-first" // iPhone : installer l'app d'abord
  | "disabled" // clés non saisies sur le serveur
  | "denied" // refusé dans les réglages du téléphone
  | "off"
  | "on";

/** Clé publique VAPID (base64url) → octets pour `applicationServerKey`. */
export function keyBytes(base64url: string): Uint8Array {
  const pad = "=".repeat((4 - (base64url.length % 4)) % 4);
  const b64 = (base64url + pad).replace(/-/g, "+").replace(/_/g, "/");
  const raw = globalThis.atob(b64);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export function isIos(userAgent: string): boolean {
  return /iPhone|iPad|iPod/i.test(userAgent);
}

function supported(): boolean {
  return (
    Platform.OS === "web" &&
    typeof navigator !== "undefined" &&
    "serviceWorker" in navigator &&
    typeof globalThis.PushManager !== "undefined" &&
    typeof globalThis.Notification !== "undefined"
  );
}

async function registration(): Promise<ServiceWorkerRegistration | null> {
  if (!supported()) return null;
  return (await navigator.serviceWorker.getRegistration()) ?? null;
}

type Key = { enabled: boolean; public_key: string };

export async function pushState(api: ApiClient): Promise<PushState> {
  if (Platform.OS !== "web" || typeof navigator === "undefined")
    return "unsupported";
  if (!supported())
    return isIos(navigator.userAgent) && !isStandalone()
      ? "install-first"
      : "unsupported";
  const key = await api.request<Key>("/api/v1/push/key/");
  if (!key.enabled) return "disabled";
  if (Notification.permission === "denied") return "denied";
  const reg = await registration();
  const sub = await reg?.pushManager.getSubscription();
  return sub ? "on" : "off";
}

/** Demande l'accord puis abonne ce téléphone. */
export async function enablePush(api: ApiClient): Promise<PushState> {
  const key = await api.request<Key>("/api/v1/push/key/");
  if (!key.enabled) return "disabled";
  const permission = await Notification.requestPermission();
  if (permission !== "granted")
    return permission === "denied" ? "denied" : "off";
  const reg = (await registration()) ?? (await navigator.serviceWorker.ready);
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(key.public_key) as BufferSource,
    }));
  const json = sub.toJSON();
  await api.request("/api/v1/push/subscribe/", {
    method: "POST",
    body: { endpoint: json.endpoint, keys: json.keys },
  });
  return "on";
}

export async function disablePush(api: ApiClient): Promise<PushState> {
  const reg = await registration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await api
      .request("/api/v1/push/unsubscribe/", {
        method: "POST",
        body: { endpoint: sub.endpoint },
      })
      .catch(() => undefined);
    await sub.unsubscribe();
  }
  return "off";
}
