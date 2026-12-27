import { afterAll, beforeAll, expect, test } from "vitest";
import { markReminderSent } from "@sharadox/calendar-web-library/reminder-sent";
import { writeEventSchedule } from "@sharadox/calendar-web-library/event-schedule-store";
import { createTestEventDatabase } from "@sharadox/calendar-web-library/test-event-database";
import type { TestEventDatabase } from "@sharadox/calendar-web-library/test-event-database/type";

let memory: TestEventDatabase;
beforeAll(async () => {
  memory = await createTestEventDatabase();
}, 120_000);
afterAll(() => memory.close());

test("marks a reminder sent once per occurrence, answering whether this call marked it", async () => {
  const { folderId } = await memory.createFolder();
  const itemId = await memory.createItem(folderId);
  await writeEventSchedule(memory.database, itemId, {
    start: "2027-01-04T10:00:00Z",
    end: "2027-01-04T11:00:00Z",
    timeZone: "UTC",
    allDay: false,
    rule: "FREQ=DAILY",
    exclusions: [],
    reminders: [600],
  });
  const { id } = await memory.database
    .selectFrom("event_reminder")
    .select("id")
    .where("item_id", "=", itemId)
    .executeTakeFirstOrThrow();
  expect(
    await markReminderSent(memory.database, { eventReminderId: id, occurrenceStartsAt: "2027-01-04T10:00:00Z" }),
  ).toBe(true);
  expect(
    await markReminderSent(memory.database, { eventReminderId: id, occurrenceStartsAt: "2027-01-04T10:00:00Z" }),
  ).toBe(false);
  expect(
    await markReminderSent(memory.database, { eventReminderId: id, occurrenceStartsAt: "2027-01-05T10:00:00Z" }),
  ).toBe(true);
});
