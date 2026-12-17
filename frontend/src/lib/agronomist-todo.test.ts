import { describe, expect, it } from "vitest";

import {
  type TodoItem,
  byLevel,
  isStrong,
  rowTone,
  todoHeadline,
} from "./agronomist-todo";

function item(over: Partial<TodoItem>): TodoItem {
  return {
    key: "k",
    level: "week",
    kind: "followups",
    title: "3 suivis à faire",
    detail: "",
    count: 3,
    action: "Y aller",
    href: "/diagnostics?statut=followups",
    organization: null,
    ...over,
  } as TodoItem;
}

describe("À faire de l'agronome", () => {
  it("regroupe par niveau en gardant l'ordre", () => {
    const items = [
      item({ key: "a", level: "urgent", kind: "urgent_diagnostics" }),
      item({ key: "b" }),
      item({ key: "c", level: "later", kind: "knowledge" }),
      item({ key: "d", level: "urgent", kind: "prepare_campaign" }),
    ];
    const g = byLevel(items);
    expect(g.urgent.map((i) => i.key)).toEqual(["a", "d"]);
    expect(g.week.map((i) => i.key)).toEqual(["b"]);
    expect(g.later.map((i) => i.key)).toEqual(["c"]);
  });

  it("ton, bouton et sous-titre", () => {
    expect(rowTone(item({ kind: "urgent_diagnostics" }))).toBe("danger");
    expect(rowTone(item({ kind: "escalated" }))).toBe("danger");
    expect(rowTone(item({ kind: "prepare_campaign" }))).toBe("warning");
    expect(rowTone(item({}))).toBe("plain");
    expect(isStrong(item({ level: "urgent" }))).toBe(true);
    expect(isStrong(item({}))).toBe(false);
    expect(todoHeadline([item({}), item({})])).toBe(
      "2 choses à faire, rangées par urgence. Le plus pressé en premier.",
    );
    expect(todoHeadline([])).toBe(
      "Rien à faire pour le moment : tout est à jour.",
    );
  });
});
