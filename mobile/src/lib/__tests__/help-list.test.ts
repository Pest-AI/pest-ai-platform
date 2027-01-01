import { groupRequests, hoursWaiting, oldestLine, topicCounts } from "../help-list";

const NOW = Date.UTC(2027, 0, 5, 12);
const at = (h: number) => new Date(NOW - h * 3_600_000).toISOString();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const req = (id: string, topic: string, h: number, status = "open"): any => ({ id, topic, status, created_at: at(h) });

test("attente en heures", () => {
  expect(hoursWaiting(req("a", "plant", 5), NOW)).toBeCloseTo(5);
});

test("décompte par sujet, dans l'ordre, inconnu compté comme Autre", () => {
  expect(topicCounts([req("a", "water", 1), req("b", "plant", 1), req("c", "water", 2), req("d", "zzz", 1)])).toEqual([
    { topic: "plant", count: 1 },
    { topic: "water", count: 2 },
    { topic: "other", count: 1 },
  ]);
});

test("groupes : plus d'un jour d'abord (ancienne en tête), puis les 24 dernières heures", () => {
  const rows = [req("a", "plant", 2), req("b", "water", 30), req("c", "inputs", 80), req("d", "harvest", 10), req("e", "other", 5, "handled")];
  const g = groupRequests(rows, "open", NOW);
  expect(g.map((x) => [x.key, x.rows.map((r) => r.id)])).toEqual([
    ["late", ["c", "b"]],
    ["today", ["a", "d"]],
  ]);
  expect(groupRequests(rows, "handled", NOW)).toEqual([{ key: "done", title: "Traitées", late: false, rows: [rows[4]] }]);
  expect(groupRequests([], "open", NOW)).toEqual([]);
});

test("ligne de la plus ancienne", () => {
  expect(oldestLine([req("a", "plant", 52), req("b", "plant", 3)], NOW)).toBe("La plus ancienne attend depuis 2 j");
  expect(oldestLine([req("a", "plant", 5)], NOW)).toBe("La plus ancienne attend depuis 5 h");
  expect(oldestLine([req("a", "plant", 0.2)], NOW)).toBe("Toutes arrivées il y a moins d'une heure");
  expect(oldestLine([req("a", "plant", 5, "handled")], NOW)).toBe("");
});
