import { expect, test } from "vitest";
import { checkEventSchedule, isEventSchedule } from "@sharadox/calendar-web-library/event-schedule-check";
import { RecurrenceError } from "@sharadox/calendar-web-library/recurrence-error";

const schedule = {
  start: "2027-01-04T10:00:00Z",
  end: "2027-01-04T11:00:00Z",
  timeZone: "Europe/Lisbon",
  allDay: false,
  rule: "FREQ=WEEKLY;BYDAY=MO",
  exclusions: [],
  reminders: [600],
};

test("takes a schedule whose rule this library expands, and gives it back checked", () => {
  expect(checkEventSchedule(schedule)).toEqual(schedule);
  expect(isEventSchedule(schedule)).toBe(true);
  expect(isEventSchedule({ ...schedule, rule: null })).toBe(true);
});

test("refuses a schedule of the wrong shape, or with a rule it can't expand", () => {
  expect(() => checkEventSchedule({ ...schedule, rule: "FREQ=HOURLY" })).toThrow(RecurrenceError);
  expect(() => checkEventSchedule({ ...schedule, end: "soon" })).toThrow();
  expect(isEventSchedule({ ...schedule, rule: "FREQ=YEARLY;BYWEEKNO=1" })).toBe(false);
  expect(isEventSchedule(null)).toBe(false);
  expect(isEventSchedule({ ...schedule, start: "2027-01-04T12:00:00Z" })).toBe(false);
});
