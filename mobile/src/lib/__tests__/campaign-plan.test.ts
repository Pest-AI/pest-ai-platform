import { byVillage, isLate, counts, dueLabel, progress, tabOf, tasksFor, weekEnd, type PlanTask } from "../campaign-plan";

const TODAY = "2027-01-06"; // un mercredi

function task(over: Partial<PlanTask>): PlanTask {
  return {
    id: over.id ?? "t",
    kind: "stage",
    role: "agent",
    stage: "opening",
    stage_label: "Ouverture",
    title: "Tâche",
    detail: "",
    starts_on: TODAY,
    due_on: TODAY,
    status: "todo",
    late: false,
    target: null,
    achieved: 0,
    group: "",
    village: "",
    parcel: null,
    producer: null,
    ...over,
  };
}

test("fin de semaine : le dimanche", () => {
  expect(weekEnd(TODAY)).toBe("2027-01-10");
  expect(weekEnd("2027-01-10")).toBe("2027-01-10");
  expect(weekEnd("2027-01-11")).toBe("2027-01-17");
});

test("onglets : fait, semaine (retard compris), plus tard, annulée exclue", () => {
  expect(tabOf(task({ status: "done" }), TODAY)).toBe("done");
  expect(tabOf(task({ starts_on: "2026-12-20", due_on: "2027-01-02", late: true }), TODAY)).toBe("week");
  expect(tabOf(task({ starts_on: "2027-01-10" }), TODAY)).toBe("week");
  expect(tabOf(task({ starts_on: "2027-01-11" }), TODAY)).toBe("later");
  expect(tabOf(task({ status: "cancelled" }), TODAY)).toBeNull();
});

test("tri : retard d'abord puis échéance ; comptes par onglet", () => {
  const list = [
    task({ id: "a", due_on: "2027-01-09" }),
    task({ id: "b", due_on: "2027-01-03", late: true }),
    task({ id: "c", due_on: "2027-01-07" }),
    task({ id: "d", starts_on: "2027-02-01", due_on: "2027-02-07" }),
    task({ id: "e", status: "done" }),
  ];
  expect(tasksFor(list, "week", TODAY).map((t) => t.id)).toEqual(["b", "c", "a"]);
  expect(counts(list, TODAY)).toEqual({ done: 1, week: 3, later: 1 });
});

test("regroupement par village, sans village en tête", () => {
  const groups = byVillage([task({ id: "1", village: "Ndiawara" }), task({ id: "2" }), task({ id: "3", village: "Diattar" }), task({ id: "4", village: "Ndiawara" })]);
  expect(groups.map((g) => [g.village, g.tasks.map((t) => t.id)])).toEqual([
    ["", ["2"]],
    ["Diattar", ["3"]],
    ["Ndiawara", ["1", "4"]],
  ]);
});

test("libellés d'échéance et avancement", () => {
  expect(dueLabel(task({ due_on: "2027-01-04" }), TODAY)).toBe("2 j de retard");
  expect(dueLabel(task({}), TODAY)).toBe("Aujourd'hui");
  expect(dueLabel(task({ due_on: "2027-01-07" }), TODAY)).toBe("Demain");
  expect(dueLabel(task({ due_on: "2027-01-10" }), TODAY)).toBe("Dans 4 j");
  expect(dueLabel(task({ due_on: "2027-02-14" }), TODAY)).toBe("Avant le 14 févr.");
  expect(progress(task({ target: 6, achieved: 3 }))).toBe(0.5);
  expect(progress(task({ target: 6, achieved: 9 }))).toBe(1);
  expect(progress(task({ status: "done" }))).toBe(1);
});

test("retard calculé sur la date du téléphone", () => {
  expect(isLate(task({ due_on: "2027-01-05" }), TODAY)).toBe(true);
  expect(isLate(task({ due_on: "2027-01-05", status: "done" }), TODAY)).toBe(false);
  expect(isLate(task({ due_on: TODAY, late: true }), TODAY)).toBe(false);
});
