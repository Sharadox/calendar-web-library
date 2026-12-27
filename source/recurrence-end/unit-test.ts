import { expect, test } from "vitest";
import { findRecurrenceEnd } from "@sharadox/calendar-web-library/recurrence-end";
import type { EventSchedule } from "@sharadox/calendar-web-library/event-schedule/type";

const schedule: EventSchedule = {
  start: "2027-01-04T10:00:00Z",
  end: "2027-01-04T11:00:00Z",
  timeZone: "Europe/Lisbon",
  allDay: false,
  rule: null,
  exclusions: [],
  reminders: [],
};

test("an event that doesn't repeat ends at its end; one that repeats forever has no end", () => {
  expect(findRecurrenceEnd(schedule)).toBe("2027-01-04T11:00:00Z");
  expect(findRecurrenceEnd({ ...schedule, rule: "FREQ=WEEKLY" })).toBeNull();
});

test("a rule with COUNT or UNTIL ends at its last occurrence's end, exclusions left out", () => {
  expect(findRecurrenceEnd({ ...schedule, rule: "FREQ=DAILY;COUNT=3" })).toBe("2027-01-06T11:00:00Z");
  expect(findRecurrenceEnd({ ...schedule, rule: "FREQ=DAILY;COUNT=3", exclusions: ["2027-01-06T10:00:00Z"] })).toBe(
    "2027-01-05T11:00:00Z",
  );
  expect(findRecurrenceEnd({ ...schedule, rule: "FREQ=DAILY;UNTIL=20270105T235959Z" })).toBe("2027-01-05T11:00:00Z");
  expect(
    findRecurrenceEnd({
      ...schedule,
      start: "2027-04-25",
      end: "2027-04-26",
      allDay: true,
      rule: "FREQ=YEARLY;COUNT=2",
    }),
  ).toBe("2028-04-26");
});

test("a rule whose every occurrence is excluded ends at its first one's end", () => {
  expect(findRecurrenceEnd({ ...schedule, rule: "FREQ=DAILY;COUNT=1", exclusions: ["2027-01-04T10:00:00Z"] })).toBe(
    "2027-01-04T11:00:00Z",
  );
});

test("an UNTIL more than a hundred years away counts as forever, and many occurrences are all counted", () => {
  expect(findRecurrenceEnd({ ...schedule, rule: "FREQ=DAILY;UNTIL=21270105" })).toBeNull();
  expect(findRecurrenceEnd({ ...schedule, rule: "FREQ=DAILY;UNTIL=20570103T235959Z" })).toBe("2057-01-03T11:00:00Z");
});
