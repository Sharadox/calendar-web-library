import { expect, test } from "vitest";
import { calendarMetadataSchema } from "@sharadox/calendar-web-library/calendar-metadata";

test("takes a calendar's name, color and description, the description may be empty", () => {
  const work = { name: "Work", color: "#3366ff", description: "" };
  expect(calendarMetadataSchema.parse(work)).toEqual(work);
});

test("refuses a calendar without a name, color or description", () => {
  expect(calendarMetadataSchema.safeParse({ name: "", color: "#3366ff", description: "" }).success).toBe(false);
  expect(calendarMetadataSchema.safeParse({ name: "Work", description: "" }).success).toBe(false);
  expect(calendarMetadataSchema.safeParse({ name: "Work", color: "", description: "" }).success).toBe(false);
  expect(calendarMetadataSchema.safeParse({ name: "Work", color: "#3366ff" }).success).toBe(false);
});
