/**
 * Client de l'API PEST AI pour l'app mobile.
 *
 * Contrairement au Web OS (BFF, ADR-0008), l'app native parle directement à l'API :
 * - jetons JWT gardés dans le stockage sécurisé du téléphone (jamais en clair) ;
 * - jeton d'accès renouvelé automatiquement sur une réponse 401, une seule fois à la fois
 *   (le jeton de rafraîchissement est à usage unique : rotation + liste noire côté API) ;
 * - **on ne déconnecte que si l'API refuse la session (401)** : serveur lent, endormi ou
 *   réseau coupé = « réseau indisponible », la session et les données du téléphone restent ;
 * - type de session envoyé à la connexion : `device` (app installée, 90 jours) ou `browser`
 *   (navigateur, 3 jours), durées sans utilisation ;
 * - délai maximal par requête : sans réponse, l'erreur est « réseau indisponible » ;
 * - en-tête X-Workspace passé explicitement pour toute route d'espace.
 *
 * Deux modes de session :
 * - « native » (téléphone) : jetons d'accès et de renouvellement dans le coffre sécurisé ;
 * - « cookie » (navigateur, PWA) : le jeton de renouvellement est un cookie httpOnly posé par
 *   l'API sur `/api/v1/auth/web/`, illisible par la page ; seul le jeton d'accès (15 min) est
 *   gardé, en mémoire. Au rechargement de la page, il est redemandé avec le cookie.
 */
import { apiErrorMessage } from "./errors";
import { KEYS, type KeyValueStore } from "./storage";

/** Message affiché quand l'API limite les tentatives de connexion (429). */
export const TOO_MANY_ATTEMPTS = "Trop de tentatives. Patientez une minute avant de réessayer.";

export class NetworkError extends Error {
  constructor(message = "Connexion impossible. Vérifiez votre réseau et réessayez.") {
    super(message);
    this.name = "NetworkError";
  }
}

/** Serveur lent ou en train de démarrer : la session n'est pas en cause. */
export const SERVER_WAKING = "Connexion au serveur… Vos données restent sur le téléphone.";

type Refresh = "ok" | "expired" | "unavailable";

export class SessionExpiredError extends Error {
  constructor() {
    super("Votre session a expiré. Reconnectez-vous.");
    this.name = "SessionExpiredError";
  }
}

/** Téléphone déclaré perdu ou révoqué par PEST AI (lot 15) : données du compte effacées. */
/** Lot 21C : l'app du producteur n'est pas dans le contrat de sa coopérative. */
export class ServiceClosedError extends SessionExpiredError {
  constructor(message: string) {
    super();
    this.message = message;
    this.name = "ServiceClosedError";
  }
}

export class DeviceRevokedError extends SessionExpiredError {
  constructor(message?: string) {
    super();
    this.message =
      message ||
      "Ce téléphone a été déclaré perdu ou révoqué par PEST AI. Les données du compte gardées sur l'appareil ont été effacées. Contactez votre administrateur.";
    this.name = "DeviceRevokedError";
  }
}

const REVOKED_CODE = "device_revoked";
const SERVICE_CLOSED_CODE = "producer_app_closed";

/** Comptes console (Sécurité 2) : pas de connexion depuis l'app terrain. */
export const CONSOLE_ONLY =
  "Ce compte d'administration se connecte depuis le Web OS (app.pestai.africa), avec la double authentification.";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(apiErrorMessage(body));
    this.name = "ApiError";
  }
}

type Options = {
  method?: "GET" | "POST" | "PATCH";
  body?: unknown;
  workspace?: string | null;
  auth?: boolean;
  query?: Record<string, string | number | undefined>;
  /** « blob » : contenu brut d'un fichier au lieu de JSON. */
  as?: "json" | "blob";
};

export type ApiClient = ReturnType<typeof createApiClient>;
export type SessionMode = "native" | "cookie";

const ROUTES = {
  native: { login: "/api/v1/auth/token/", pin: "/api/v1/auth/pin/", refresh: "/api/v1/auth/token/refresh/", logout: "/api/v1/auth/logout/" },
  cookie: { login: "/api/v1/auth/web/token/", pin: "/api/v1/auth/web/pin/", refresh: "/api/v1/auth/web/refresh/", logout: "/api/v1/auth/web/logout/" },
} as const;

export function createApiClient({
  baseUrl,
  store,
  fetchImpl = fetch,
  timeoutMs = 20_000,
  mode = "native",
  sessionKind = () => "device",
  deviceId = async () => null,
  onDeviceRevoked = async () => undefined,
  onServiceClosed = async () => undefined,
}: {
  baseUrl: string;
  store: KeyValueStore;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  mode?: SessionMode;
  /** `device` si l'app est installée, sinon `browser` (lu à chaque connexion). */
  sessionKind?: () => "device" | "browser";
  /** Identifiant d'installation joint à chaque requête (`X-Device`), pour bloquer un téléphone perdu. */
  deviceId?: () => Promise<string | null>;
  /** Appelé quand l'API signale l'appareil révoqué : effacer les données gardées. */
  onDeviceRevoked?: () => Promise<void>;
  /** Appelé quand l'app du producteur est fermée par le contrat (lot 21C), avec le message. */
  onServiceClosed?: (message: string) => Promise<void>;
}) {
  let refreshing: Promise<Refresh> | null = null;
  let revokedMessage: string | null = null;
  const routes = ROUTES[mode];
  const cookie = mode === "cookie";

  async function send(path: string, init: RequestInit): Promise<Response> {
    const id = await deviceId().catch(() => null);
    if (id) init = { ...init, headers: { ...(init.headers as Record<string, string>), "X-Device": id } };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetchImpl(`${baseUrl}${path}`, {
        ...init,
        // Mode cookie : le navigateur joint le cookie de session (même origine uniquement).
        ...(cookie ? { credentials: "same-origin" as const } : null),
        signal: controller.signal,
      });
    } catch {
      throw new NetworkError();
    } finally {
      clearTimeout(timer);
    }
  }

  async function readJson(response: Response): Promise<unknown> {
    const text = await response.text();
    if (!text) return null;
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }

  /**
   * Renouvelle le jeton d'accès. Une seule tentative à la fois, partagée par les appels en cours.
   * `expired` : l'API refuse la session. `unavailable` : pas de réponse exploitable (serveur qui
   * démarre, réseau coupé) — la session est gardée.
   */
  function refreshTokens(): Promise<Refresh> {
    if (!refreshing) {
      refreshing = (async (): Promise<Refresh> => {
        let response: Response;
        try {
          if (cookie) {
            // App installée : la session passe en « appareil » (90 jours) si elle ne l'est pas.
            response = await send(routes.refresh, {
              method: "POST",
              headers: { "Content-Type": "application/json", Accept: "application/json" },
              body: JSON.stringify({ session: sessionKind() }),
            });
          } else {
            const refresh = await store.get(KEYS.refresh);
            if (!refresh) return "expired";
            response = await send(routes.refresh, {
              method: "POST",
              headers: { "Content-Type": "application/json", Accept: "application/json" },
              body: JSON.stringify({ refresh }),
            });
          }
        } catch {
          return "unavailable";
        }
        if (response.status === 401) {
          const body = (await readJson(response.clone())) as { code?: string; detail?: string } | null;
          if (body?.code === REVOKED_CODE) revokedMessage = body.detail ?? "";
          return "expired";
        }
        if (response.status === 400) return "expired";
        if (!response.ok) return "unavailable";
        const tokens = (await readJson(response)) as { access?: string; refresh?: string } | null;
        if (!tokens?.access) return "unavailable";
        await store.set(KEYS.access, tokens.access);
        if (tokens.refresh && !cookie) await store.set(KEYS.refresh, tokens.refresh);
        return "ok";
      })().finally(() => {
        refreshing = null;
      });
    }
    return refreshing;
  }

  async function clearSession() {
    await Promise.all([store.remove(KEYS.access), store.remove(KEYS.refresh), store.remove(KEYS.workspace)]);
  }

  /** L'API a refusé ce téléphone : tout ce qu'il garde du compte est effacé. */
  async function revoked(message: string | null): Promise<never> {
    revokedMessage = null;
    await clearSession();
    await onDeviceRevoked().catch(() => undefined);
    throw new DeviceRevokedError(message || undefined);
  }

  async function request<T>(path: string, options: Options = {}, retried = false): Promise<T> {
    const { method = "GET", body, workspace, auth = true, query } = options;
    const headers: Record<string, string> = { Accept: options.as === "blob" ? "*/*" : "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (workspace) headers["X-Workspace"] = workspace;
    if (auth) {
      let access = await store.get(KEYS.access);
      // Mode cookie, page rechargée : le jeton d'accès (en mémoire) est redemandé avec le cookie.
      if (!access && cookie && !retried) {
        const renewed = await refreshTokens();
        if (revokedMessage !== null) return revoked(revokedMessage);
        if (renewed === "unavailable") throw new NetworkError(SERVER_WAKING);
        if (renewed === "ok") access = await store.get(KEYS.access);
      }
      if (!access) throw new SessionExpiredError();
      headers.Authorization = `Bearer ${access}`;
    }
    const search = query
      ? new URLSearchParams(
          Object.entries(query)
            .filter((entry): entry is [string, string | number] => entry[1] !== undefined && entry[1] !== "")
            .map(([k, v]) => [k, String(v)]),
        ).toString()
      : "";
    const response = await send(`${path}${search ? `?${search}` : ""}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    if (response.status === 401) {
      const body = (await readJson(response.clone())) as { code?: string; detail?: string } | null;
      if (body?.code === REVOKED_CODE) return revoked(body.detail ?? null);
    }
    if (response.status === 401 && auth) {
      const renewed = retried ? "expired" : await refreshTokens();
      if (revokedMessage !== null) return revoked(revokedMessage);
      if (renewed === "ok") return request<T>(path, options, true);
      if (renewed === "unavailable") throw new NetworkError(SERVER_WAKING);
      await clearSession();
      throw new SessionExpiredError();
    }
    if (response.status === 403) {
      const body = (await readJson(response.clone())) as { code?: string; detail?: string } | null;
      if (body?.code === SERVICE_CLOSED_CODE) {
        const message = body.detail ?? "L'app du producteur n'est pas incluse dans le contrat de votre coopérative.";
        await clearSession();
        await onServiceClosed(message).catch(() => undefined);
        throw new ServiceClosedError(message);
      }
    }
    // Fichier (photo, document) : contenu brut, lu avec les mêmes droits que les données.
    if (options.as === "blob") {
      if (!response.ok) throw new ApiError(response.status, await readJson(response));
      return (await response.blob()) as T;
    }
    const data = await readJson(response);
    if (!response.ok) throw new ApiError(response.status, data);
    return data as T;
  }

  return {
    request,
    clearSession,

    /** Connexion par numéro E.164 et mot de passe ; les jetons vont dans le stockage sécurisé. */
    async login(phoneNumber: string, password: string) {
      try {
        const tokens = await request<{ access?: string; refresh?: string; mfa_required?: boolean }>(routes.login, {
          method: "POST",
          auth: false,
          body: { phone_number: phoneNumber, password, session: sessionKind() },
        });
        // Compte console (double authentification) : il se connecte depuis le Web OS.
        if (tokens.mfa_required || !tokens.access) throw new ApiError(403, { detail: CONSOLE_ONLY });
        await store.set(KEYS.access, tokens.access);
        if (tokens.refresh && !cookie) await store.set(KEYS.refresh, tokens.refresh);
      } catch (error) {
        if (error instanceof ApiError && (error.status === 400 || error.status === 401)) {
          throw new ApiError(error.status, { detail: "Numéro de téléphone ou mot de passe incorrect." });
        }
        if (error instanceof ApiError && error.status === 429) {
          throw new ApiError(429, { detail: TOO_MANY_ATTEMPTS });
        }
        throw error;
      }
    },

    /**
     * Connexion par numéro et code PIN (lot 19G). Erreurs : 401 (message unique du serveur),
     * 423 (code bloqué quelques minutes), 429 (trop d'essais pour ce numéro).
     */
    async loginWithPin(phoneNumber: string, pin: string) {
      try {
        const tokens = await request<{ access: string; refresh?: string }>(routes.pin, {
          method: "POST",
          auth: false,
          body: { phone_number: phoneNumber, pin, session: sessionKind() },
        });
        await store.set(KEYS.access, tokens.access);
        if (tokens.refresh && !cookie) await store.set(KEYS.refresh, tokens.refresh);
      } catch (error) {
        if (error instanceof ApiError && error.status === 429) {
          throw new ApiError(429, { detail: TOO_MANY_ATTEMPTS });
        }
        if (error instanceof ApiError && error.status === 400) {
          throw new ApiError(401, { detail: "Numéro ou code PIN incorrect." });
        }
        throw error;
      }
    },

    /** Activation d'un compte invité : code transmis par l'organisation + mot de passe choisi. */
    /** Activation : mot de passe, ou code PIN et langue (lot 20A). */
    async activate(phoneNumber: string, code: string, secret: { password?: string; pin?: string; language?: string }) {
      try {
        await request<unknown>("/api/v1/auth/activate/", {
          method: "POST",
          auth: false,
          body: {
            phone_number: phoneNumber,
            code: code.trim().toUpperCase(),
            ...(secret.pin ? { new_pin: secret.pin } : { new_password: secret.password ?? "" }),
            ...(secret.language ? { language: secret.language } : {}),
          },
        });
      } catch (error) {
        if (error instanceof ApiError && error.status === 429) {
          throw new ApiError(429, { detail: TOO_MANY_ATTEMPTS });
        }
        throw error;
      }
    },

    /** Déconnexion : le jeton de rafraîchissement est invalidé côté API (si le réseau le permet). */
    async logout() {
      try {
        if (cookie) {
          await request(routes.logout, { method: "POST", auth: false });
        } else {
          const refresh = await store.get(KEYS.refresh);
          if (refresh) await request(routes.logout, { method: "POST", auth: false, body: { refresh } });
        }
      } catch {
        // Hors ligne : le jeton expirera de lui-même ; la session locale est effacée dans tous les cas.
      }
      await clearSession();
    },

    /** Mode cookie : la page ne peut pas voir le cookie, c'est la première requête qui tranche. */
    async hasSession() {
      return cookie ? true : Boolean(await store.get(KEYS.refresh));
    },

    getWorkspace: () => store.get(KEYS.workspace),
    setWorkspace: (workspace: string) => store.set(KEYS.workspace, workspace),
  };
}
