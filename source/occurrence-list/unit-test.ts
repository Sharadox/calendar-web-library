import { expect, test } from "vitest";
import { listOccurrences } from "@sharadox/calendar-web-library/occurrence-list";
import type { CalendarEvent } from "@sharadox/calendar-web-library/occurrence-list/type";

const event = (eventId: string, schedule: Partial<CalendarEvent["schedule"]>, title = eventId): CalendarEvent => ({
  eventId,
  folderId: "folder",
  title,
  color: "#3366ff",
  schedule: {
    start: "2027-01-04T10:00:00Z",
    end: "2027-01-04T11:00:00Z",
    timeZone: "Europe/Lisbon",
    allDay: false,
    rule: null,
    exclusions: [],
    reminders: [],
    ...schedule,
  },
});

test("answers every occurrence in the range, sorted, all-day ones first on their day", () => {
  const events = [
    event("standup", { start: "2027-01-04T09:00:00Z", end: "2027-01-04T09:15:00Z", rule: "FREQ=DAILY;COUNT=3" }),
    event("dentist", { start: "2027-01-05T08:00:00Z", end: "2027-01-05T08:30:00Z" }),
    event("holiday", { start: "2027-01-05", end: "2027-01-06", allDay: true }),
  ];
  const occurrences = listOccurrences(events, {
    from: "2027-01-05T00:00:00Z",
    to: "2027-01-07T00:00:00Z",
    timeZone: "Europe/Lisbon",
  });
  expect(occurrences.map(({ eventId, start }) => `${eventId} ${start}`)).toEqual([
    "holiday 2027-01-05",
    "dentist 2027-01-05T08:00:00Z",
    "standup 2027-01-05T09:00:00Z",
    "standup 2027-01-06T09:00:00Z",
  ]);
  expect(occurrences[0]).toEqual({
    eventId: "holiday",
    folderId: "folder",
    start: "2027-01-05",
    end: "2027-01-06",
    allDay: true,
    recurring: false,
    title: "holiday",
    color: "#3366ff",
  });
  expect(occurrences[2]!.recurring).toBe(true);
});

test("places all-day events on the viewer's own days", () => {
  const holiday = event("holiday", { start: "2027-01-05", end: "2027-01-06", allDay: true });
  // 2027-01-05 in Tokyo is 2027-01-04T15:00Z to 2027-01-05T15:00Z.
  const range = (from: string, to: string, timeZone: string) =>
    listOccurrences([holiday], { from, to, timeZone }).length;
  expect(range("2027-01-04T14:00:00Z", "2027-01-04T15:00:00Z", "Asia/Tokyo")).toBe(0);
  expect(range("2027-01-04T15:00:00Z", "2027-01-04T15:30:00Z", "Asia/Tokyo")).toBe(1);
  expect(range("2027-01-05T15:00:00Z", "2027-01-05T16:00:00Z", "Asia/Tokyo")).toBe(0);
  expect(range("2027-01-05T15:00:00Z", "2027-01-05T16:00:00Z", "America/Los_Angeles")).toBe(1);
});

test("caps how many it answers, keeping the earliest", () => {
  const events = [
    event("late", { start: "2027-01-04T12:00:00Z", end: "2027-01-04T13:00:00Z", rule: "FREQ=DAILY" }),
    event("early", { start: "2027-01-04T08:00:00Z", end: "2027-01-04T09:00:00Z", rule: "FREQ=DAILY" }),
  ];
  const occurrences = listOccurrences(events, {
    from: "2027-01-01T00:00:00Z",
    to: "2028-01-01T00:00:00Z",
    timeZone: "UTC",
    limit: 3,
  });
  expect(occurrences.map(({ eventId, start }) => `${eventId} ${start.slice(0, 13)}`)).toEqual([
    "early 2027-01-04T08",
    "late 2027-01-04T12",
    "early 2027-01-05T08",
  ]);
  expect(
    listOccurrences(events, { from: "2027-01-01T00:00:00Z", to: "2027-01-02T00:00:00Z", timeZone: "UTC" }),
  ).toEqual([]);
});

test("orders events that start together by their id", () => {
  const occurrences = listOccurrences([event("b", {}), event("a", {})], {
    from: "2027-01-04T00:00:00Z",
    to: "2027-01-05T00:00:00Z",
    timeZone: "UTC",
  });
  expect(occurrences.map(({ eventId }) => eventId)).toEqual(["a", "b"]);
});
