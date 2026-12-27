import { expect, test } from "vitest";
import { formatRecurrence } from "@sharadox/calendar-web-library/recurrence-format";
import { parseRecurrence } from "@sharadox/calendar-web-library/recurrence-parse";

test("writes a rule in one canonical order, leaving defaults out", () => {
  expect(formatRecurrence(parseRecurrence("wkst=MO;interval=1;freq=daily"))).toBe("FREQ=DAILY");
  expect(
    formatRecurrence(
      parseRecurrence(
        "WKST=SU;BYSETPOS=-1;BYDAY=2MO,-1FR,TU;BYMONTHDAY=1,-1;BYMONTH=1,12;COUNT=10;INTERVAL=2;FREQ=MONTHLY",
      ),
    ),
  ).toBe("FREQ=MONTHLY;INTERVAL=2;COUNT=10;BYMONTH=1,12;BYMONTHDAY=1,-1;BYDAY=2MO,-1FR,TU;BYSETPOS=-1;WKST=SU");
});

test("writes UNTIL back in the form it was read", () => {
  for (const rule of [
    "FREQ=WEEKLY;UNTIL=19971224T000000Z",
    "FREQ=WEEKLY;UNTIL=19971224T093000",
    "FREQ=YEARLY;UNTIL=20271231",
  ])
    expect(formatRecurrence(parseRecurrence(rule))).toBe(rule);
});
