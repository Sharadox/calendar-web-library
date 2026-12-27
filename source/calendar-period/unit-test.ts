import { expect, test } from "vitest";
import { AGENDA_DAYS, periodDays, periodMove, periodTitle } from "@sharadox/calendar-web-library/calendar-period";

test("each view covers its days: a day, a week from its first weekday, a month's whole weeks, the agenda's days", () => {
  expect(periodDays("day", "2027-07-07", 1)).toEqual(["2027-07-07"]);
  expect(periodDays("week", "2027-07-07", 1)).toEqual([
    "2027-07-05",
    "2027-07-06",
    "2027-07-07",
    "2027-07-08",
    "2027-07-09",
    "2027-07-10",
    "2027-07-11",
  ]);
  expect(periodDays("week", "2027-07-07", 0)[0]).toBe("2027-07-04");
  const month = periodDays("month", "2027-07-20", 1);
  expect(month[0]).toBe("2027-06-28");
  expect(month.at(-1)).toBe("2027-08-08");
  // Always six weeks, so the grid keeps its height from month to month.
  expect(month).toHaveLength(42);
  expect(AGENDA_DAYS).toBe(30);
  const agenda = periodDays("agenda", "2027-07-07", 1);
  expect(agenda).toHaveLength(30);
  expect(agenda[0]).toBe("2027-07-07");
});

test("Previous and Next move by the view's length", () => {
  expect(periodMove("day", "2027-07-31", 1)).toBe("2027-08-01");
  expect(periodMove("week", "2027-07-07", -1)).toBe("2027-06-30");
  expect(periodMove("month", "2027-01-31", 1)).toBe("2027-02-28");
  expect(periodMove("agenda", "2027-07-07", 1)).toBe("2027-08-06");
});

test("the period's title, in the reader's language", () => {
  expect(periodTitle("month", "2027-07-07", "en-US", 1)).toBe("July 2027");
  expect(periodTitle("month", "2027-07-07", "pt-PT", 1)).toBe("Julho de 2027");
  expect(periodTitle("day", "2027-07-07", "en-US", 1)).toBe("Wednesday, July 7, 2027");
  expect(periodTitle("day", "2027-07-07", "pt-PT", 1)).toBe("Quarta-feira, 7 de julho de 2027");
  expect(periodTitle("week", "2027-07-07", "en-US", 1)).toBe("July 5\u2009–\u200911, 2027");
  expect(periodTitle("agenda", "2027-07-07", "en-US", 1)).toBe("July 7\u2009–\u2009August 5, 2027");
});
