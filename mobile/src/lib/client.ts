import { Platform } from "react-native";

import { createApiClient } from "./api";
import { API_BASE_URL, REQUEST_TIMEOUT_MS, SESSION_MODE } from "./config";
import { isStandalone } from "./pwa";
import { store } from "./storage";

/** Client API unique de l'app. */
export const api = createApiClient({
  baseUrl: API_BASE_URL,
  store,
  timeoutMs: REQUEST_TIMEOUT_MS,
  mode: SESSION_MODE,
  // Téléphone (app native) ou app installée depuis le navigateur : session « appareil » (90 jours).
  sessionKind: () => (Platform.OS !== "web" || isStandalone() ? "device" : "browser"),
});
