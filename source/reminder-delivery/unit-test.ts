import { afterAll, beforeAll, expect, test } from "vitest";
import { listReminderDeliveries, markReminderDelivered } from "@sharadox/calendar-web-library/reminder-delivery";
import { writeEventSchedule } from "@sharadox/calendar-web-library/event-schedule-store";
import { createTestEventDatabase } from "@sharadox/calendar-web-library/test-event-database";
import type { TestEventDatabase } from "@sharadox/calendar-web-library/test-event-database/type";

let memory: TestEventDatabase;
beforeAll(async () => {
  memory = await createTestEventDatabase();
}, 120_000);
afterAll(() => memory.close());

async function makeReminder() {
  const { folderId, accountId } = await memory.createFolder();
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
  return { folderId, itemId, accountId, eventReminderId: id };
}

test("records each member's delivery once per occurrence, and lists who already has it", async () => {
  const { folderId, accountId, eventReminderId } = await makeReminder();
  const other = await memory.addMember(folderId);
  const occurrence = { eventReminderId, occurrenceStartsAt: "2027-01-04T10:00:00Z" };
  expect(await listReminderDeliveries(memory.database, occurrence)).toEqual(new Set());
  expect(await markReminderDelivered(memory.database, { ...occurrence, accountId })).toBe(true);
  expect(await markReminderDelivered(memory.database, { ...occurrence, accountId })).toBe(false);
  expect(await listReminderDeliveries(memory.database, occurrence)).toEqual(new Set([accountId]));
  expect(await markReminderDelivered(memory.database, { ...occurrence, accountId: other })).toBe(true);
  expect(await listReminderDeliveries(memory.database, occurrence)).toEqual(new Set([accountId, other]));
  expect(
    await listReminderDeliveries(memory.database, { eventReminderId, occurrenceStartsAt: "2027-01-05T10:00:00Z" }),
  ).toEqual(new Set());
});

test("deliveries go with their item", async () => {
  const { itemId, accountId, eventReminderId } = await makeReminder();
  const occurrence = { eventReminderId, occurrenceStartsAt: "2027-01-04T10:00:00Z" };
  await markReminderDelivered(memory.database, { ...occurrence, accountId });
  await memory.database.deleteFrom("item").where("id", "=", itemId).execute();
  const left = await memory.database
    .selectFrom("event_reminder_delivery")
    .select("id")
    .where("event_reminder_id", "=", eventReminderId)
    .execute();
  expect(left).toEqual([]);
});

test("claims each channel apart, so a retry never repeats one; without a channel, a claim is the contact channel's", async () => {
  const { accountId, eventReminderId } = await makeReminder();
  const occurrence = { eventReminderId, occurrenceStartsAt: "2027-01-04T10:00:00Z" };
  expect(await markReminderDelivered(memory.database, { ...occurrence, accountId, channel: "device" })).toBe(true);
  expect(await markReminderDelivered(memory.database, { ...occurrence, accountId, channel: "device" })).toBe(false);
  expect(await listReminderDeliveries(memory.database, { ...occurrence, channel: "device" })).toEqual(
    new Set([accountId]),
  );
  expect(await listReminderDeliveries(memory.database, occurrence)).toEqual(new Set());
  expect(await listReminderDeliveries(memory.database, { ...occurrence, channel: "application" })).toEqual(new Set());
  expect(await markReminderDelivered(memory.database, { ...occurrence, accountId })).toBe(true);
  expect(await markReminderDelivered(memory.database, { ...occurrence, accountId, channel: "contact" })).toBe(false);
  expect(await listReminderDeliveries(memory.database, { ...occurrence, channel: "contact" })).toEqual(
    new Set([accountId]),
  );
  expect(await markReminderDelivered(memory.database, { ...occurrence, accountId, channel: "application" })).toBe(true);
  const rows = await memory.database
    .selectFrom("event_reminder_delivery")
    .select("id")
    .where("event_reminder_id", "=", eventReminderId)
    .execute();
  expect(rows.length).toBe(1);
});
