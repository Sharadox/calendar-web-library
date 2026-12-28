import { afterAll, beforeAll, expect, test } from "vitest";
import {
  checkReminderChannels,
  readReminderChannels,
  REMINDER_CHANNELS,
  setReminderChannels,
} from "@sharadox/calendar-web-library/reminder-channel";
import { writeEventSchedule } from "@sharadox/calendar-web-library/event-schedule-store";
import { createTestEventDatabase } from "@sharadox/calendar-web-library/test-event-database";
import type { TestEventDatabase } from "@sharadox/calendar-web-library/test-event-database/type";
import type { EventSchedule } from "@sharadox/calendar-web-library/event-schedule/type";

let memory: TestEventDatabase;
beforeAll(async () => {
  memory = await createTestEventDatabase();
}, 120_000);
afterAll(() => memory.close());

const schedule = (reminders: number[]): EventSchedule => ({
  start: "2027-01-04T10:00:00Z",
  end: "2027-01-04T11:00:00Z",
  timeZone: "UTC",
  allDay: false,
  rule: null,
  exclusions: [],
  reminders,
});

async function makeEvent(reminders: number[]) {
  const { folderId, accountId } = await memory.createFolder();
  const itemId = await memory.createItem(folderId);
  await writeEventSchedule(memory.database, itemId, schedule(reminders));
  return { folderId, accountId, itemId };
}

test("names the three channels, and checks a choice: at least one, each known, in their order, once", () => {
  expect(REMINDER_CHANNELS).toEqual(["contact", "application", "device"]);
  expect(checkReminderChannels(["device", "contact", "device"])).toEqual(["contact", "device"]);
  expect(() => checkReminderChannels([])).toThrow(/at least one/);
  expect(() => checkReminderChannels(["contact", "pigeon" as never])).toThrow(/channel/);
});

test("a new reminder reaches its people by Contact Communication until told otherwise", async () => {
  const { itemId } = await makeEvent([600, 0]);
  expect(await readReminderChannels(memory.database, [itemId])).toEqual(
    new Map([
      [
        itemId,
        [
          { offsetSeconds: 0, channels: ["contact"] },
          { offsetSeconds: 600, channels: ["contact"] },
        ],
      ],
    ]),
  );
  expect(await readReminderChannels(memory.database, [])).toEqual(new Map());
});

test("sets a reminder's channels, any mix of the three, and keeps them when the schedule is written again", async () => {
  const { itemId } = await makeEvent([600]);
  expect(
    await setReminderChannels(memory.database, { itemId, offsetSeconds: 600, channels: ["application", "device"] }),
  ).toBe(true);
  expect((await readReminderChannels(memory.database, [itemId])).get(itemId)).toEqual([
    { offsetSeconds: 600, channels: ["application", "device"] },
  ]);
  await writeEventSchedule(memory.database, itemId, schedule([600, 3600]));
  expect((await readReminderChannels(memory.database, [itemId])).get(itemId)).toEqual([
    { offsetSeconds: 600, channels: ["application", "device"] },
    { offsetSeconds: 3600, channels: ["contact"] },
  ]);
  expect(
    await setReminderChannels(memory.database, {
      itemId,
      offsetSeconds: 600,
      channels: ["contact", "application", "device"],
    }),
  ).toBe(true);
  expect((await readReminderChannels(memory.database, [itemId])).get(itemId)![0]!.channels).toEqual([
    "contact",
    "application",
    "device",
  ]);
});

test("inside the caller's transaction too, and refuses a reminder with no channel or one that isn't there", async () => {
  const { itemId } = await makeEvent([600]);
  await memory.database.transaction().execute(async (transaction) => {
    expect(await setReminderChannels(transaction, { itemId, offsetSeconds: 600, channels: ["device"] })).toBe(true);
  });
  expect((await readReminderChannels(memory.database, [itemId])).get(itemId)![0]!.channels).toEqual(["device"]);
  await expect(setReminderChannels(memory.database, { itemId, offsetSeconds: 600, channels: [] })).rejects.toThrow(
    /at least one/,
  );
  expect((await readReminderChannels(memory.database, [itemId])).get(itemId)![0]!.channels).toEqual(["device"]);
  expect(await setReminderChannels(memory.database, { itemId, offsetSeconds: 60, channels: ["contact"] })).toBe(false);
});

test("an event without reminders has none to read, and the channels go with their reminder", async () => {
  const { itemId } = await makeEvent([]);
  expect(await readReminderChannels(memory.database, [itemId])).toEqual(new Map());
  const other = await makeEvent([600]);
  const { id } = await memory.database
    .selectFrom("event_reminder")
    .select("id")
    .where("item_id", "=", other.itemId)
    .executeTakeFirstOrThrow();
  await writeEventSchedule(memory.database, other.itemId, schedule([]));
  const left = await memory.database
    .selectFrom("event_reminder_contact")
    .select("id")
    .where("event_reminder_id", "=", id)
    .execute();
  expect(left).toEqual([]);
});
