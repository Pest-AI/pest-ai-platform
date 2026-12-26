import { afterEach, describe, expect, it} from "vitest"

import {
    clearListCache, 
    getListCache,
    type ListCacheEntry,
    setListCache
} from "./client-list-cache";

type IssueStub = { id: number, name: string};

describe("client-list-cache", () => {
    afterEach(() => {
        clearListCache();
    })

    it("retourne undefined pour une clé absente", () => {
        expect(getListCache<IssueStub>("knowledge:issues")).toBeUndefined();
    })

    it("enregistre et recupére une entrée typée", () => {
        const entry: ListCacheEntry<IssueStub> = {
            items: [{id: 1, name: "Mildiou"}],
            lastServerPage: 1,
            totalCount: 12,
        };
        setListCache("knowledge:issues", entry);
        expect(getListCache<IssueStub>("knowledge:issues")).toEqual(entry);
    });

    it("écrase une entrée existante avec la même clé sans toucher aux autres", () => {
    setListCache<IssueStub>("knowledge:issues", {
      items: [{ id: 1, name: "Mildiou" }],
      lastServerPage: 1,
      totalCount: 10,
    });
    setListCache<IssueStub>("producers:list", {
      items: [{ id: 99, name: "Coopérative Nord" }],
      lastServerPage: 1,
      totalCount: 1,
    });

    setListCache<IssueStub>("knowledge:issues", {
      items: [
        { id: 1, name: "Mildiou" },
        { id: 2, name: "Rouille" },
      ],
      lastServerPage: 2,
      totalCount: 10,
    });

    expect(getListCache<IssueStub>("knowledge:issues")?.lastServerPage).toBe(2);
    expect(getListCache<IssueStub>("knowledge:issues")?.items).toHaveLength(2);
    expect(getListCache<IssueStub>("producers:list")?.items).toEqual([
      { id: 99, name: "Coopérative Nord" },
    ]);
  });

  it("vide toutes les entrées lors de clearListCache", () => {
    setListCache<IssueStub>("knowledge:issues", {
      items: [{ id: 1, name: "Mildiou" }],
      lastServerPage: 1,
      totalCount: 1,
    });
    setListCache<IssueStub>("suivi:observations", {
      items: [{ id: 2, name: "Obs 1" }],
      lastServerPage: 1,
      totalCount: 1,
    });

    clearListCache();

    expect(getListCache("knowledge:issues")).toBeUndefined();
    expect(getListCache("suivi:observations")).toBeUndefined();
  });

});