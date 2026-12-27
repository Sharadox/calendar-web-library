import { expect, test } from "vitest";
import {
  eventScheduleSchema,
  isAllDayDate,
  isInstant,
  isTimeZone,
} from "@sharadox/calendar-web-library/event-schedule";
import type { EventSchedule } from "@sharadox/calendar-web-library/event-schedule/type";

const meeting: EventSchedule = {
  start: "2027-01-04T10:00:00Z",
  end: "2027-01-04T11:00:00.000Z",
  timeZone: "Europe/Lisbon",
  allDay: false,
  rule: "FREQ=WEEKLY;BYDAY=MO",
  exclusions: ["2027-01-11T10:00:00Z"],
  reminders: [600, 0],
};

const holiday: EventSchedule = {
  start: "2027-04-25",
  end: "2027-04-26",
  timeZone: "Europe/Lisbon",
  allDay: true,
  rule: null,
  exclusions: [],
  reminders: [],
};

test("takes a timed event's schedule in UTC instants and an all-day one in plain dates", () => {
  expect(eventScheduleSchema.parse(meeting)).toEqual(meeting);
  expect(eventScheduleSchema.parse(holiday)).toEqual(holiday);
  expect(eventScheduleSchema.parse({ ...meeting, end: meeting.start })).toMatchObject({ end: meeting.start });
  expect(eventScheduleSchema.parse({ ...meeting, timeZone: "UTC", reminders: [-300] }).reminders).toEqual([-300]);
});

test("refuses times in the wrong form for the kind of event", () => {
  const refused = (schedule: unknown) => expect(eventScheduleSchema.safeParse(schedule).success).toBe(false);
  refused({ ...meeting, start: "2027-01-04T10:00:00+01:00" });
  refused({ ...meeting, start: "2027-01-04" });
  refused({ ...meeting, exclusions: ["2027-01-11"] });
  refused({ ...holiday, start: "2027-04-25T00:00:00Z" });
  refused({ ...holiday, exclusions: ["2027-04-25T00:00:00Z"] });
  refused({ ...meeting, start: "2027-02-30T10:00:00Z" });
  refused({ ...holiday, start: "2027-02-30", end: "2027-03-01" });
});

test("refuses an end before its start, and an all-day end that isn't at least a day later", () => {
  const refused = (schedule: unknown) => expect(eventScheduleSchema.safeParse(schedule).success).toBe(false);
  refused({ ...meeting, end: "2027-01-04T09:59:59Z" });
  refused({ ...holiday, end: holiday.start });
  refused({ ...holiday, end: "2027-04-24" });
});

test("refuses an unknown time zone, a rule with its RRULE: prefix, and odd reminders", () => {
  const refused = (schedule: unknown) => expect(eventScheduleSchema.safeParse(schedule).success).toBe(false);
  refused({ ...meeting, timeZone: "Europe/Atlantis" });
  refused({ ...meeting, timeZone: "" });
  refused({ ...meeting, rule: "RRULE:FREQ=DAILY" });
  refused({ ...meeting, rule: "" });
  refused({ ...meeting, reminders: [1.5] });
  refused({ ...meeting, reminders: [600, 600] });
  refused({ ...meeting, reminders: [366 * 86_400 + 1] });
  refused({ ...meeting, reminders: Array.from({ length: 21 }, (_, index) => index * 60) });
  refused({ ...meeting, exclusions: Array.from({ length: 1001 }, () => meeting.start) });
  refused({ ...meeting, rule: undefined });
});

test("tells instants and all-day dates apart", () => {
  expect(isInstant("2027-01-04T10:00:00Z")).toBe(true);
  expect(isInstant("2027-01-04T10:00:00.123Z")).toBe(true);
  expect(isInstant("2027-01-04T25:00:00Z")).toBe(false);
  expect(isInstant("2027-01-04")).toBe(false);
  expect(isAllDayDate("2027-01-04")).toBe(true);
  expect(isAllDayDate("2027-13-04")).toBe(false);
  expect(isAllDayDate("2027-01-04T10:00:00Z")).toBe(false);
});

test("knows IANA time zones", () => {
  expect(isTimeZone("Europe/Lisbon")).toBe(true);
  expect(isTimeZone("Mars/Olympus")).toBe(false);
  expect(isTimeZone("")).toBe(false);
});
