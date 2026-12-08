import { DeviceRevokedError, SessionExpiredError, createApiClient } from "../api";
import { KEYS, type KeyValueStore } from "../storage";

function memoryStore(initial: Record<string, string> = {}): KeyValueStore & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    get: async (k) => data[k] ?? null,
    set: async (k, v) => {
      data[k] = v;
    },
    remove: async (k) => {
      delete data[k];
    },
  };
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const REVOKED = { code: "device_revoked", detail: "Ce téléphone a été déclaré perdu." };

describe("téléphone perdu ou volé (lot 15)", () => {
  it("joint l'identifiant d'installation à chaque requête", async () => {
    const fetchImpl = jest.fn(async (_u: RequestInfo | URL, _i?: RequestInit) => json(200, {}));
    const api = createApiClient({
      baseUrl: "https://api.test",
      store: memoryStore({ [KEYS.access]: "A1" }),
      fetchImpl,
      deviceId: async () => "inst-1",
    });
    await api.request("/api/v1/me/");
    await api.login("+221771234567", "secret").catch(() => undefined);
    for (const [, init] of fetchImpl.mock.calls) {
      expect((init?.headers as Record<string, string>)["X-Device"]).toBe("inst-1");
    }
  });

  it("sans identifiant, aucun en-tête X-Device", async () => {
    const fetchImpl = jest.fn(async (_u: RequestInfo | URL, _i?: RequestInit) => json(200, {}));
    const api = createApiClient({ baseUrl: "https://api.test", store: memoryStore({ [KEYS.access]: "A1" }), fetchImpl });
    await api.request("/api/v1/me/");
    expect((fetchImpl.mock.calls[0]![1]?.headers as Record<string, string>)["X-Device"]).toBeUndefined();
  });

  it("appareil révoqué : session et données effacées, erreur dédiée", async () => {
    const store = memoryStore({ [KEYS.access]: "A1", [KEYS.refresh]: "R1", [KEYS.workspace]: "org:1" });
    const wipe = jest.fn(async () => undefined);
    const api = createApiClient({
      baseUrl: "https://api.test",
      store,
      fetchImpl: async () => json(401, REVOKED),
      deviceId: async () => "inst-1",
      onDeviceRevoked: wipe,
    });
    const error = await api.request("/api/v1/me/").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DeviceRevokedError);
    expect(error).toBeInstanceOf(SessionExpiredError); // les écrans existants ramènent à la connexion
    expect((error as Error).message).toBe(REVOKED.detail);
    expect(wipe).toHaveBeenCalledTimes(1);
    expect(store.data).toEqual({});
  });

  it("révocation découverte au renouvellement de la session", async () => {
    const store = memoryStore({ [KEYS.access]: "old", [KEYS.refresh]: "R1" });
    const wipe = jest.fn(async () => undefined);
    const fetchImpl = jest.fn(async (url: RequestInfo | URL) =>
      String(url).includes("/token/refresh/") ? json(401, REVOKED) : json(401, { detail: "expired" }),
    );
    const api = createApiClient({ baseUrl: "https://api.test", store, fetchImpl, onDeviceRevoked: wipe });
    await expect(api.request("/api/v1/me/")).rejects.toBeInstanceOf(DeviceRevokedError);
    expect(wipe).toHaveBeenCalledTimes(1);
  });

  it("connexion refusée sur un appareil révoqué, avec le bon message", async () => {
    const wipe = jest.fn(async () => undefined);
    const api = createApiClient({
      baseUrl: "https://api.test",
      store: memoryStore(),
      fetchImpl: async () => json(401, REVOKED),
      onDeviceRevoked: wipe,
    });
    await expect(api.login("+221771234567", "x")).rejects.toThrow(REVOKED.detail);
    expect(wipe).toHaveBeenCalled();
  });

  it("une session simplement expirée ne déclenche pas l'effacement", async () => {
    const wipe = jest.fn(async () => undefined);
    const api = createApiClient({
      baseUrl: "https://api.test",
      store: memoryStore({ [KEYS.access]: "old", [KEYS.refresh]: "R1" }),
      fetchImpl: async () => json(401, { detail: "Token is invalid" }),
      onDeviceRevoked: wipe,
    });
    const error = await api.request("/api/v1/me/").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SessionExpiredError);
    expect(error).not.toBeInstanceOf(DeviceRevokedError);
    expect(wipe).not.toHaveBeenCalled();
  });
});
