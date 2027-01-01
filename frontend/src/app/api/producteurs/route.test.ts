import { beforeEach, describe, expect, it, vi } from "vitest";

import { currentWorkspace, getApi } from "@/lib/api/client";

import { GET } from "./route";

vi.mock("@/lib/api/client", () => ({
  currentWorkspace: vi.fn(),
  getApi: vi.fn(),
}));

const currentWorkspaceMock = vi.mocked(currentWorkspace);
const getApiMock = vi.mocked(getApi);
const apiGet = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  currentWorkspaceMock.mockResolvedValue("org:test");
  getApiMock.mockResolvedValue({ GET: apiGet } as never);
});

describe("GET /api/producteurs", () => {
  it("forwards filters and page to the backend", async () => {
    const result = { count: 1, results: [{ id: "producer-1" }] };
    apiGet.mockResolvedValue({ data: result, response: { status: 200 } });

    const response = await GET(
      new Request(
        "http://localhost/api/producteurs?q=Jean&status=active&relationship=member&sex=female&page=3",
      ),
    );

    expect(apiGet).toHaveBeenCalledWith("/api/v1/producers/", {
      params: {
        header: { "X-Workspace": "org:test" },
        query: {
          page: 3,
          q: "Jean",
          status: "active",
          relationship: "member",
          sex: "female",
        },
      },
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(result);
  });

  it("defaults invalid filters and page", async () => {
    apiGet.mockResolvedValue({ data: { count: 0, results: [] }, response: { status: 200 } });

    await GET(
      new Request(
        "http://localhost/api/producteurs?q=%20%20&status=unknown&relationship=unknown&sex=unknown&page=-2",
      ),
    );

    expect(apiGet).toHaveBeenCalledWith("/api/v1/producers/", {
      params: {
        header: { "X-Workspace": "org:test" },
        query: {
          page: 1,
          q: undefined,
          status: undefined,
          relationship: undefined,
          sex: undefined,
        },
      },
    });
  });

  it("returns 400 without an active workspace", async () => {
    currentWorkspaceMock.mockResolvedValue(null);

    const response = await GET(new Request("http://localhost/api/producteurs"));

    expect(response.status).toBe(400);
  });
});
