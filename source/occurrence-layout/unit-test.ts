import { expect, test } from "vitest";
import {
  allDayOnDay,
  daySegments,
  instantAt,
  occurrenceKey,
  occurrencesOnDay,
} from "@sharadox/calendar-web-library/occurrence-layout";
import type { ViewOccurrence } from "@sharadox/calendar-web-library/occurrence-layout/type";

const LISBON = "Europe/Lisbon";
const occurrence = (overrides: Partial<ViewOccurrence>): ViewOccurrence => ({
  eventId: "event",
  folderId: "folder",
  start: "2027-07-05T08:00:00Z",
  end: "2027-07-05T09:00:00Z",
  allDay: false,
  recurring: false,
  title: "Dentist",
  color: "#1565c0",
  ...overrides,
});

test("a key tells repeated occurrences of one event apart", () => {
  expect(occurrenceKey(occurrence({ eventId: "a", start: "2027-07-05T08:00:00Z" }))).toBe("a|2027-07-05T08:00:00Z");
});

test("a day lists its all-day occurrences first, then timed ones by start, in the time zone", () => {
  const late = occurrence({ eventId: "late", start: "2027-07-05T22:30:00Z", end: "2027-07-05T23:30:00Z" });
  const early = occurrence({ eventId: "early", start: "2027-07-05T06:00:00Z", end: "2027-07-05T07:00:00Z" });
  const holiday = occurrence({ eventId: "holiday", allDay: true, start: "2027-07-04", end: "2027-07-07" });
  const other = occurrence({ eventId: "other", allDay: true, start: "2027-07-06", end: "2027-07-07" });
  const list = [late, early, holiday, other];
  // 22:30 UTC is 23:30 in Lisbon (summer): still the 5th.
  expect(occurrencesOnDay(list, "2027-07-05", LISBON).map(({ eventId }) => eventId)).toEqual([
    "holiday",
    "early",
    "late",
  ]);
  // In Tokyo it's already the 6th.
  expect(occurrencesOnDay(list, "2027-07-06", "Asia/Tokyo").map(({ eventId }) => eventId)).toEqual([
    "holiday",
    "other",
    "late",
  ]);
  // The end date is not included.
  expect(allDayOnDay(list, "2027-07-07")).toEqual([]);
  expect(allDayOnDay(list, "2027-07-04").map(({ eventId }) => eventId)).toEqual(["holiday"]);
});

test("all-day occurrences of one day sort by start, then title", () => {
  const second = occurrence({ eventId: "b", allDay: true, start: "2027-07-05", end: "2027-07-06", title: "B" });
  const first = occurrence({ eventId: "a", allDay: true, start: "2027-07-05", end: "2027-07-06", title: "A" });
  const longer = occurrence({ eventId: "c", allDay: true, start: "2027-07-04", end: "2027-07-06", title: "C" });
  expect(allDayOnDay([second, first, longer], "2027-07-05").map(({ title }) => title)).toEqual(["C", "A", "B"]);
});

test("timed occurrences become minutes of the day, overlapping ones side by side", () => {
  const first = occurrence({ eventId: "first", start: "2027-07-05T08:00:00Z", end: "2027-07-05T10:00:00Z" });
  const second = occurrence({ eventId: "second", start: "2027-07-05T09:00:00Z", end: "2027-07-05T09:30:00Z" });
  const third = occurrence({ eventId: "third", start: "2027-07-05T09:30:00Z", end: "2027-07-05T11:00:00Z" });
  const alone = occurrence({ eventId: "alone", start: "2027-07-05T14:00:00Z", end: "2027-07-05T14:00:00Z" });
  const segments = daySegments([alone, third, second, first], "2027-07-05", LISBON);
  expect(
    segments.map(({ occurrence: { eventId }, start, end, lane, lanes }) => [eventId, start, end, lane, lanes]),
  ).toEqual([
    ["first", 540, 660, 0, 2],
    ["second", 600, 630, 1, 2],
    ["third", 630, 720, 1, 2],
    // No length still draws 20 minutes.
    ["alone", 900, 920, 0, 1],
  ]);
  expect(segments[0]).toMatchObject({ continuesBefore: false, continuesAfter: false });
});

test("occurrences starting together put the longer first", () => {
  const short = occurrence({ eventId: "short", start: "2027-07-05T08:00:00Z", end: "2027-07-05T08:30:00Z" });
  const long = occurrence({ eventId: "long", start: "2027-07-05T08:00:00Z", end: "2027-07-05T10:00:00Z" });
  expect(
    daySegments([short, long], "2027-07-05", LISBON).map(({ occurrence: { eventId }, lane }) => [eventId, lane]),
  ).toEqual([
    ["long", 0],
    ["short", 1],
  ]);
});

test("an occurrence over midnight is cut into both days; all-day ones stay out of the hours", () => {
  const night = occurrence({ start: "2027-07-05T21:00:00Z", end: "2027-07-06T01:00:00Z" });
  const holiday = occurrence({ allDay: true, start: "2027-07-05", end: "2027-07-06" });
  expect(daySegments([night, holiday], "2027-07-05", LISBON)).toEqual([
    expect.objectContaining({ start: 1320, end: 1440, continuesBefore: false, continuesAfter: true }),
  ]);
  expect(daySegments([night], "2027-07-06", LISBON)).toEqual([
    expect.objectContaining({ start: 0, end: 120, continuesBefore: true, continuesAfter: false }),
  ]);
  // Ending at midnight exactly doesn't touch the next day.
  const toMidnight = occurrence({ start: "2027-07-05T22:00:00Z", end: "2027-07-05T23:00:00Z" });
  expect(daySegments([toMidnight], "2027-07-06", LISBON)).toEqual([]);
  expect(occurrencesOnDay([toMidnight], "2027-07-06", LISBON)).toEqual([]);
});

test("a wall-clock minute of a day becomes an instant, midnight at the end included", () => {
  expect(instantAt("2027-07-05", 9 * 60 + 30, LISBON)).toBe("2027-07-05T08:30:00.000Z");
  expect(instantAt("2027-07-05", 1440, LISBON)).toBe("2027-07-05T23:00:00.000Z");
  expect(instantAt("2027-01-05", 0, LISBON)).toBe("2027-01-05T00:00:00.000Z");
});
