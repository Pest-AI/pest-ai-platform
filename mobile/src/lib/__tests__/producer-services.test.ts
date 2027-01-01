import { diagnosticState, harvestSoon, homeServices, shortDate } from "../producer-services";

const row = (over: Record<string, unknown>) => ({
  parcel: { id: "p", agroid: "A", local_name: "Casier C5" },
  allowed: false,
  reason: "",
  message: "",
  remaining: 0,
  crop: "Riz",
  opens_on: null,
  step: "",
  ...over,
});
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const elig = (rows: any[]) => ({ limit: 3, parcels: rows });

test("date courte", () => {
  expect(shortDate("2027-01-12")).toBe("12 janv.");
});

test("diagnostic ouvert, fermé avec date, ou raison", () => {
  expect(diagnosticState(null).open).toBe(true);
  expect(diagnosticState(elig([row({ allowed: true, step: "Désherbage" })]))).toMatchObject({ open: true, step: "Désherbage" });
  const closed = diagnosticState(
    elig([
      row({ reason: "outside_window", opens_on: "2027-02-10", step: "Floraison" }),
      row({ reason: "outside_window", opens_on: "2027-01-12", step: "Désherbage" }),
    ]),
  );
  expect(closed).toMatchObject({ open: false, opensOn: "2027-01-12", hint: "S'ouvre le 12 janv. · Désherbage" });
  expect(diagnosticState(elig([row({ reason: "limit" })])).hint).toBe("Limite du mois atteinte");
  expect(diagnosticState(elig([row({ reason: "not_started" })])).hint).toBe("Quand votre culture sera semée");
  expect(diagnosticState(elig([])).open).toBe(false);
});

test("récolte proche", () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pack = (from: string | null, to: string | null) => ({ cycles: [{ harvest_from: from, harvest_to: to }] }) as any;
  expect(harvestSoon(pack("2027-02-20", "2027-03-05"), "2027-01-01")).toBe(false);
  expect(harvestSoon(pack("2027-01-25", "2027-02-05"), "2027-01-01")).toBe(true);
  expect(harvestSoon(pack("2026-12-01", "2026-12-20"), "2027-01-01")).toBe(true);
  expect(harvestSoon(pack(null, null), "2027-01-01")).toBe(false);
  expect(harvestSoon(null, "2027-01-01")).toBe(false);
});

test("tuiles de l'accueil selon le moment", () => {
  const open = { open: true, hint: "", opensOn: null, step: "" };
  const shut = { ...open, open: false };
  expect(homeServices({ diag: open, tasks: 2, harvest: false })).toEqual(["diag", "travaux", "aide"]);
  expect(homeServices({ diag: shut, tasks: 0, harvest: true })).toEqual(["travaux", "aide", "diag", "recolte"]);
});
