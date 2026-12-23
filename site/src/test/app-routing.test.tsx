import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("serves the À propos page at /about", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/about");

    expect(matches.at(-1)?.routeId).toBe("/about");
  });
});

describe("Ressources routing", () => {
  it("serves /ressources and both founding articles", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes("/ressources").at(-1)?.routeId).toBe("/ressources/");
    for (const slug of [
      "identite-numerique-parcelles",
      "intelligence-artificielle-agricole-afrique",
    ]) {
      expect(router.matchRoutes(`/ressources/blog/${slug}`).at(-1)?.routeId).toBe(
        "/ressources/blog/$slug",
      );
    }
  });
});
