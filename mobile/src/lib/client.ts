import { Platform } from "react-native";

import { createApiClient } from "./api";
import { API_BASE_URL, REQUEST_TIMEOUT_MS, SESSION_MODE } from "./config";
import { wipeDeviceData } from "./device-revocation";
import { currentDeviceId } from "./outbox";
import { isStandalone } from "./pwa";
import { noteServiceClosed } from "./service-closed";
import { store } from "./storage";

/** Client API unique de l'app. */
export const api = createApiClient({
  baseUrl: API_BASE_URL,
  store,
  timeoutMs: REQUEST_TIMEOUT_MS,
  mode: SESSION_MODE,
  // Téléphone (app native) ou app installée depuis le navigateur : session « appareil » (90 jours).
  sessionKind: () => (Platform.OS !== "web" || isStandalone() ? "device" : "browser"),
  // Téléphone perdu ou volé (lot 15) : l'API reconnaît l'appareil et peut le bloquer.
  deviceId: currentDeviceId,
  onDeviceRevoked: wipeDeviceData,
  // Lot 21C : app du producteur hors contrat, message gardé pour l'écran de connexion.
  onServiceClosed: noteServiceClosed,
});
