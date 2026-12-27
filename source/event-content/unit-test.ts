import { expect, test } from "vitest";
import { EVENT_CONTENT_VERSION, eventContentSchema } from "@sharadox/calendar-web-library/event-content";
import type { EventContent } from "@sharadox/calendar-web-library/event-content/type";

const dentist: EventContent = {
  version: 1,
  title: "Dentist",
  notes: "Bring the forms.",
  place: "Rua Direita 1, Faro",
  guests: [{ name: "Ana", email: "ana@example.com" }],
  uid: "a1b2c3@example.com",
};

test("takes an event's content, every string present, empty ones included", () => {
  expect(eventContentSchema.parse(dentist)).toEqual(dentist);
  const empty = { version: EVENT_CONTENT_VERSION, title: "", notes: "", place: "", guests: [], uid: "" };
  expect(eventContentSchema.parse(empty)).toEqual(empty);
  expect(EVENT_CONTENT_VERSION).toBe(1);
});

test("refuses content with a part missing, another version, or a guest without both strings", () => {
  const withoutNotes: Partial<EventContent> = { ...dentist };
  delete withoutNotes.notes;
  expect(eventContentSchema.safeParse(withoutNotes).success).toBe(false);
  expect(eventContentSchema.safeParse({ ...dentist, version: 2 }).success).toBe(false);
  expect(eventContentSchema.safeParse({ ...dentist, guests: [{ name: "Ana" }] }).success).toBe(false);
  expect(eventContentSchema.safeParse({ ...dentist, title: null }).success).toBe(false);
  expect(eventContentSchema.safeParse("Dentist").success).toBe(false);
});
