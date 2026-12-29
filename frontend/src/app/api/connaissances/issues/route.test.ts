import { beforeEach, describe, expect, it, vi } from "vitest";

import { getApi } from "@/lib/api/client";

import { GET } from "./route";

vi.mock("@/lib/api/client", () => ({
  getApi: vi.fn(),
}));

const getApiMock = vi.mocked(getApi);
const apiGet = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  getApiMock.mockResolvedValue({ GET: apiGet } as never);
});

describe("GET /api/connaissances/issues", () => {
  it("forwards valid filters and the requested page to the backend", async () => {
    const result = { count: 1, results: [{ id: "issue-1" }] };
    apiGet.mockResolvedValue({ data: result, response: { status: 200 } });

    const response = await GET(
      new Request(
        "http://localhost/api/connaissances/issues?q=%20rust%20&crop=rice&zone=vfs&type=fungus&status=validated&mine=1&page=3",
      ),
    );

    expect(apiGet).toHaveBeenCalledWith("/api/v1/knowledge/issues/", {
      params: {
        query: {
          q: "rust",
          crop: "rice",
          zone: "vfs",
          type: "fungus",
          status: "validated",
          mine: true,
          page: 3,
        },
      },
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(result);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("defaults invalid pagination and omits invalid filters", async () => {
    apiGet.mockResolvedValue({ data: { count: 0, results: [] }, response: { status: 200 } });

    await GET(
      new Request(
        "http://localhost/api/connaissances/issues?q=%20%20&crop=bad-code&zone=bad%2Fzone&type=unknown&status=unknown&mine=true&page=-2",
      ),
    );

    expect(apiGet).toHaveBeenCalledWith("/api/v1/knowledge/issues/", {
      params: {
        query: {
          q: undefined,
          crop: undefined,
          zone: undefined,
          type: undefined,
          status: undefined,
          mine: undefined,
          page: 1,
        },
      },
    });
  });

  it("returns an error response when the backend does not provide data", async () => {
    apiGet.mockResolvedValue({ data: undefined, response: { status: 403 } });

    const response = await GET(new Request("http://localhost/api/connaissances/issues"));

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      detail: "Impossible de charger les problèmes.",
    });
  });
});
