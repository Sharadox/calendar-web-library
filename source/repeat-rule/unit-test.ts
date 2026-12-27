import { expect, test } from "vitest";
import { REPEAT_WEEKDAYS, repeatChoice, repeatRule, weekdayCode } from "@sharadox/calendar-web-library/repeat-rule";
import type { RepeatChoice } from "@sharadox/calendar-web-library/repeat-rule/type";

// 2027-07-07 is a Wednesday.
const START = "2027-07-07";
const choice = (overrides: Partial<RepeatChoice>): RepeatChoice => ({
  preset: "none",
  interval: 1,
  frequency: "WEEKLY",
  days: [],
  kept: "",
  ...overrides,
});

test("the days of the week, Monday first, and a date's own", () => {
  expect(REPEAT_WEEKDAYS).toEqual(["MO", "TU", "WE", "TH", "FR", "SA", "SU"]);
  expect(weekdayCode(START)).toBe("WE");
  expect(weekdayCode("2027-07-11")).toBe("SU");
});

test("each preset makes its RRULE value", () => {
  expect(repeatRule(choice({ preset: "none" }), START)).toBeNull();
  expect(repeatRule(choice({ preset: "daily" }), START)).toBe("FREQ=DAILY");
  expect(repeatRule(choice({ preset: "weekly" }), START)).toBe("FREQ=WEEKLY;BYDAY=WE");
  expect(repeatRule(choice({ preset: "monthly" }), START)).toBe("FREQ=MONTHLY");
  expect(repeatRule(choice({ preset: "yearly" }), START)).toBe("FREQ=YEARLY");
  expect(repeatRule(choice({ preset: "weekdays" }), START)).toBe("FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR");
  expect(repeatRule(choice({ preset: "kept", kept: "FREQ=DAILY;COUNT=5" }), START)).toBe("FREQ=DAILY;COUNT=5");
});

test("a custom rule writes its interval and, weekly, its days in the week's order", () => {
  expect(repeatRule(choice({ preset: "custom", interval: 2, days: ["FR", "MO"] }), START)).toBe(
    "FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,FR",
  );
  expect(repeatRule(choice({ preset: "custom", interval: 1, days: [] }), START)).toBe("FREQ=WEEKLY;BYDAY=WE");
  expect(repeatRule(choice({ preset: "custom", interval: 3, frequency: "MONTHLY", days: ["MO"] }), START)).toBe(
    "FREQ=MONTHLY;INTERVAL=3",
  );
});

test("a rule reads back as the preset it is", () => {
  expect(repeatChoice(null, START).preset).toBe("none");
  expect(repeatChoice("FREQ=DAILY", START).preset).toBe("daily");
  expect(repeatChoice("FREQ=WEEKLY;BYDAY=WE", START).preset).toBe("weekly");
  expect(repeatChoice("FREQ=WEEKLY", START).preset).toBe("weekly");
  expect(repeatChoice("FREQ=MONTHLY", START).preset).toBe("monthly");
  expect(repeatChoice("FREQ=YEARLY", START).preset).toBe("yearly");
  expect(repeatChoice("BYDAY=FR,TH,WE,TU,MO;FREQ=WEEKLY", START).preset).toBe("weekdays");
  expect(repeatChoice("FREQ=WEEKLY;BYDAY=TH", START)).toEqual({
    preset: "custom",
    interval: 1,
    frequency: "WEEKLY",
    days: ["TH"],
    kept: "",
  });
  expect(repeatChoice("FREQ=DAILY;INTERVAL=3", START)).toEqual({
    preset: "custom",
    interval: 3,
    frequency: "DAILY",
    days: ["WE"],
    kept: "",
  });
});

test("a rule the field can't show is kept as it was", () => {
  for (const rule of [
    "FREQ=DAILY;COUNT=5",
    "FREQ=MONTHLY;BYDAY=1MO",
    "FREQ=MONTHLY;BYDAY=MO",
    "FREQ=HOURLY",
    "FREQ=DAILY;INTERVAL=0",
    "FREQ=WEEKLY;BYDAY=XX",
    "nonsense",
  ]) {
    expect(repeatChoice(rule, START), rule).toEqual({
      preset: "kept",
      interval: 1,
      frequency: "WEEKLY",
      days: ["WE"],
      kept: rule,
    });
  }
});
