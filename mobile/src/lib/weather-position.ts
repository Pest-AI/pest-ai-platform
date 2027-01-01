/**
 * Lot 20H : météo de l'accueil producteur là où se trouve le téléphone.
 * La position est arrondie à 0,1° (environ 11 km) avant de quitter le téléphone : c'est la
 * maille de la météo, rien de plus précis n'est envoyé. L'accord du navigateur est demandé
 * une seule fois ; refusée ou indisponible, la météo reste celle du lieu de ses cultures.
 */
import { Platform } from "react-native";

import { ApiError, NetworkError, type ApiClient } from "./api";
import { localStore } from "./local-db";
import { cachedGet, type Cached } from "./offline-cache";
import type { components } from "./schema";

export type MyWeather = components["schemas"]["MyWeather"];
type Cell = { lat: number; lon: number };

const STORE = localStore("pestai-terrain");
const LAST = "weather:cell";
const ASKED = "weather:asked";

const tenth = (v: number) => Math.round(v * 10) / 10;

async function lastCell(): Promise<Cell | null> {
  const raw = await STORE.get(LAST).catch(() => null);
  return raw ? (JSON.parse(raw) as Cell) : null;
}

/** Dernière maille connue du téléphone (pour le lever et le coucher du soleil), sans rien demander. */
export async function weatherCell(): Promise<Cell | null> {
  return lastCell();
}

/** Pourquoi la position n'a pas été obtenue (affiché à l'agent). */
export type LocateError = "denied" | "unavailable" | "timeout";
type Located = { cell: Cell | null; error: LocateError | null };

function once(enableHighAccuracy: boolean, timeout: number, maximumAge: number): Promise<Located> {
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ cell: { lat: tenth(p.coords.latitude), lon: tenth(p.coords.longitude) }, error: null }),
      (e) => resolve({ cell: null, error: e.code === 1 ? "denied" : e.code === 3 ? "timeout" : "unavailable" }),
      { enableHighAccuracy, timeout, maximumAge },
    );
  });
}

/**
 * Position du téléphone. D'abord la position réseau (rapide, la maille de 11 km suffit) ;
 * si le téléphone n'en a pas (GPS seul, pas de wifi, intérieur), on réessaie avec le GPS,
 * plus lent mais disponible partout au champ.
 */
async function locate(): Promise<Located> {
  const quick = await once(false, 10_000, 30 * 60_000);
  if (quick.cell || quick.error === "denied") return quick;
  return once(true, 20_000, 5 * 60_000);
}

let lastError: LocateError | null = null;
/** Dernière raison d'échec de la position (null si la dernière demande a réussi). */
export const lastLocateError = () => lastError;

async function locateAndKeep(): Promise<Cell | null> {
  const { cell, error } = await locate();
  lastError = error;
  if (cell) await STORE.set(LAST, JSON.stringify(cell)).catch(() => undefined);
  return cell;
}

export type LocationPermission = "granted" | "prompt" | "denied" | "unsupported";

const geoSupported = () => Platform.OS === "web" && typeof navigator !== "undefined" && "geolocation" in navigator;

/** Accord du navigateur pour la position (sans rien demander). */
export async function locationPermission(): Promise<LocationPermission> {
  if (!geoSupported()) return "unsupported";
  try {
    const state = (await navigator.permissions?.query({ name: "geolocation" as PermissionName }))?.state;
    return state === "granted" || state === "denied" ? state : "prompt";
  } catch {
    return "prompt";
  }
}

/** Demande la position (fenêtre du navigateur si besoin) ; la maille est gardée pour la suite. */
export async function askLocation(): Promise<Cell | null> {
  if (!geoSupported()) return null;
  await STORE.set(ASKED, "1").catch(() => undefined);
  return locateAndKeep();
}

/**
 * Maille du téléphone : position du moment si permise, sinon la dernière connue.
 * `ask: false` : ne déclenche jamais la demande du navigateur (l'accueil de l'agent la fait
 * lui-même, avec une fenêtre qui explique pourquoi).
 */
export async function deviceCell({ ask = true }: { ask?: boolean } = {}): Promise<Cell | null> {
  if (!geoSupported()) return lastCell();
  const state = await locationPermission();
  if (state === "denied") {
    lastError = "denied";
    return null;
  }
  if (state === "prompt") {
    // Déjà demandé une fois : certains navigateurs (iPhone, app installée) répondent « prompt »
    // même quand la position est accordée. On la redemande donc, sans refaire la fenêtre
    // d'explication ; sans accord, le navigateur affiche sa propre question.
    const asked = await STORE.get(ASKED).catch(() => null);
    if (!asked && !ask) return lastCell();
    await STORE.set(ASKED, "1").catch(() => undefined);
  }
  return (await locateAndKeep()) ?? lastCell();
}

/** Météo du producteur, à sa position si elle est connue (copie gardée pour le hors ligne). */
export async function myWeather(api: ApiClient, workspace: string): Promise<Cached<MyWeather>> {
  const cell = await deviceCell();
  if (cell) {
    try {
      return await cachedGet<MyWeather>(api, "/api/v1/me/weather/", { workspace, query: cell });
    } catch (e) {
      if (!(e instanceof NetworkError)) throw e;
    }
  }
  return cachedGet<MyWeather>(api, "/api/v1/me/weather/", { workspace });
}

export type HereWeather = components["schemas"]["HereWeather"];
export type ParcelWeatherData = components["schemas"]["ParcelWeather"];

/**
 * Accueil de l'agent (2027) : météo à la position du téléphone (`/weather/here/`). Sans
 * position (refusée, indisponible), météo de la parcelle donnée, sinon rien.
 */
export async function agentWeather(
  api: ApiClient,
  workspace: string,
  fallbackParcel: string | null,
): Promise<{ weather: ParcelWeatherData; place: string; here: boolean; cell: Cell | null } | null> {
  const cell = await deviceCell({ ask: false });
  if (cell) {
    try {
      const r = await cachedGet<HereWeather>(api, "/api/v1/weather/here/", { workspace, query: cell });
      return { weather: r.data, place: r.data.place, here: true, cell };
    } catch (e) {
      // Réseau coupé ou refus du serveur : on se rabat sur la météo de la parcelle.
      if (!(e instanceof NetworkError) && !(e instanceof ApiError)) throw e;
    }
  }
  if (!fallbackParcel) return null;
  const r = await cachedGet<ParcelWeatherData>(api, `/api/v1/parcels/${fallbackParcel}/weather/`, { workspace });
  const [lat, lon] = r.data.cell;
  return { weather: r.data, place: "", here: false, cell: lat !== undefined && lon !== undefined ? { lat, lon } : null };
}
