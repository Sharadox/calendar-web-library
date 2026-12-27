import { expect, test } from "vitest";
import { occurrenceSchema } from "@sharadox/calendar-web-library/occurrence";
import type { Occurrence } from "@sharadox/calendar-web-library/occurrence/type";

const occurrence: Occurrence = {
  eventId: "0190a000-0000-7000-8000-000000000001",
  folderId: "0190a000-0000-7000-8000-000000000002",
  start: "2027-01-04T10:00:00Z",
  end: "2027-01-04T11:00:00Z",
  allDay: false,
  recurring: true,
  title: "Dentist",
  color: "#3366ff",
};

test("takes an occurrence, timed or all day", () => {
  expect(occurrenceSchema.parse(occurrence)).toEqual(occurrence);
  const allDay = { ...occurrence, start: "2027-04-25", end: "2027-04-26", allDay: true, recurring: false };
  expect(occurrenceSchema.parse(allDay)).toEqual(allDay);
});

test("refuses an occurrence whose times don't match its kind, or with a part missing", () => {
  expect(occurrenceSchema.safeParse({ ...occurrence, allDay: true }).success).toBe(false);
  expect(occurrenceSchema.safeParse({ ...occurrence, end: "2027-01-04T09:00:00Z" }).success).toBe(false);
  const withoutTitle: Partial<Occurrence> = { ...occurrence };
  delete withoutTitle.title;
  expect(occurrenceSchema.safeParse(withoutTitle).success).toBe(false);
});
