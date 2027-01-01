/**
 * Lot 20H : météo de l'accueil producteur là où se trouve le téléphone.
 * La position est arrondie à 0,1° (environ 11 km) avant de quitter le téléphone : c'est la
 * maille de la météo, rien de plus précis n'est envoyé. L'accord du navigateur est demandé
 * une seule fois ; refusée ou indisponible, la météo reste celle du lieu de ses cultures.
 */
import { Platform } from "react-native";

import { NetworkError, type ApiClient } from "./api";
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

function locate(): Promise<Cell | null> {
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: tenth(p.coords.latitude), lon: tenth(p.coords.longitude) }),
      () => resolve(null),
      // Précision basse suffit (maille de 11 km) : plus rapide, moins de batterie.
      { enableHighAccuracy: false, timeout: 8_000, maximumAge: 30 * 60_000 },
    );
  });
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
  const cell = await locate();
  if (cell) await STORE.set(LAST, JSON.stringify(cell)).catch(() => undefined);
  return cell;
}

/**
 * Maille du téléphone : position du moment si permise, sinon la dernière connue.
 * `ask: false` : ne déclenche jamais la demande du navigateur (l'accueil de l'agent la fait
 * lui-même, avec une fenêtre qui explique pourquoi).
 */
export async function deviceCell({ ask = true }: { ask?: boolean } = {}): Promise<Cell | null> {
  if (!geoSupported()) return lastCell();
  const state = await locationPermission();
  if (state === "denied") return null;
  if (state === "prompt") {
    if (!ask || (await STORE.get(ASKED).catch(() => null))) return lastCell();
    await STORE.set(ASKED, "1").catch(() => undefined);
  }
  const cell = await locate();
  if (!cell) return lastCell();
  await STORE.set(LAST, JSON.stringify(cell)).catch(() => undefined);
  return cell;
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
      if (!(e instanceof NetworkError)) throw e;
    }
  }
  if (!fallbackParcel) return null;
  const r = await cachedGet<ParcelWeatherData>(api, `/api/v1/parcels/${fallbackParcel}/weather/`, { workspace });
  const [lat, lon] = r.data.cell;
  return { weather: r.data, place: "", here: false, cell: lat !== undefined && lon !== undefined ? { lat, lon } : null };
}
