import { describe, expect, it } from "vitest";

import type { Task } from "./workplan";
import { addDays, formatDays, isLate, monthGrid, shiftMonth, todayBuckets, weekLanes, weekStart } from "./workplan";

function task(id: string, start_on: string, due_on: string, status: Task["status"] = "todo"): Task {
  return { id, start_on, due_on, status, title: id, kind: "other", effort_days: "1.0" } as Task;
}

describe("programme de l'équipe agronomique", () => {
  it("calcule semaines et mois sans fuseau horaire", () => {
    expect(weekStart("2027-01-02")).toBe("2026-12-28"); // samedi → lundi précédent
    expect(addDays("2027-01-30", 3)).toBe("2027-02-02");
    const grid = monthGrid("2027-01-15");
    expect(grid).toHaveLength(42);
    expect(grid[0]).toBe("2026-12-28");
    expect(shiftMonth("2027-01-31", 1)).toBe("2027-02-01");
    expect(shiftMonth("2027-01-10", -1)).toBe("2026-12-01");
  });

  it("range les tâches de la journée", () => {
    const tasks = [
      task("retard", "2027-01-02", "2027-01-08"),
      task("aujourdhui", "2027-01-05", "2027-01-10"),
      task("encours", "2027-01-09", "2027-01-20", "in_progress"),
      task("bientot", "2027-01-16", "2027-01-29"),
      task("finie", "2027-01-02", "2027-01-05", "done"),
    ];
    const b = todayBuckets(tasks, "2027-01-10");
    expect(b.late.map((t) => t.id)).toEqual(["retard"]);
    expect(b.dueToday.map((t) => t.id)).toEqual(["aujourdhui"]);
    expect(b.ongoing.map((t) => t.id)).toEqual(["encours"]);
    expect(b.upcoming.map((t) => t.id)).toEqual(["bientot"]);
    expect(isLate(tasks[4] as Task, "2027-01-10")).toBe(false);
  });

  it("place les barres d'une semaine sur des lignes libres", () => {
    const { lanes, count } = weekLanes(
      [task("a", "2027-01-02", "2027-01-08"), task("b", "2027-01-04", "2027-01-05"), task("c", "2027-01-06", "2027-01-07")],
      "2027-01-04",
    );
    const byId = Object.fromEntries(lanes.map((l) => [l.task.id, l]));
    expect(byId.a).toMatchObject({ col: 0, span: 5, lane: 0 });
    expect(byId.b).toMatchObject({ col: 0, span: 2, lane: 1 });
    expect(byId.c).toMatchObject({ col: 2, span: 2, lane: 1 });
    expect(count).toBe(2);
    expect(formatDays("1.5")).toBe("1,5 j");
    expect(formatDays("36.0")).toBe("36 j");
  });
});
