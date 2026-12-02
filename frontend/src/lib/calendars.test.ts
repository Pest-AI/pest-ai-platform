import { describe, expect, it } from "vitest";

import { calendarErrors } from "./calendars";

const base = {
  crop: "rice",
  sowing_start_month: 7,
  sowing_start_day: 15,
  sowing_end_month: 8,
  sowing_end_day: 31,
  harvest_min_days: 110,
  harvest_max_days: 130,
  stages: [{ name: "Tallage", start_day: 20, end_day: 45 }],
};

describe("calendriers culturaux", () => {
  it("accepte un calendrier complet", () => {
    expect(calendarErrors(base)).toEqual([]);
  });

  it("refuse les dates impossibles, les durées inversées et les stades vides", () => {
    expect(
      calendarErrors({ ...base, sowing_start_month: 2, sowing_start_day: 30 }),
    ).toHaveLength(1);
    expect(calendarErrors({ ...base, harvest_min_days: 140 })).toEqual([
      "La récolte au plus tôt dépasse la récolte au plus tard.",
    ]);
    expect(
      calendarErrors({
        ...base,
        crop: "",
        stages: [{ name: "", start_day: 50, end_day: 10 }],
      }),
    ).toHaveLength(3);
  });
});
