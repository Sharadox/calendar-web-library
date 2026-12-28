import { afterAll, beforeAll, expect, test } from "vitest";
import { readReminderDefault, setReminderDefault } from "@sharadox/calendar-web-library/reminder-default";
import { readReminderChannels } from "@sharadox/calendar-web-library/reminder-channel";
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

test("an account's default is Contact Communication only until it chooses, then exactly what it chose", async () => {
  const { accountId } = await memory.createFolder();
  expect(await readReminderDefault(memory.database, accountId)).toEqual(["contact"]);
  await setReminderDefault(memory.database, accountId, ["device", "application"]);
  expect(await readReminderDefault(memory.database, accountId)).toEqual(["application", "device"]);
  await memory.database
    .transaction()
    .execute((transaction) => setReminderDefault(transaction, accountId, ["application"]));
  expect(await readReminderDefault(memory.database, accountId)).toEqual(["application"]);
  await expect(setReminderDefault(memory.database, accountId, [])).rejects.toThrow(/at least one/);
  expect(await readReminderDefault(memory.database, accountId)).toEqual(["application"]);
});

test("a new reminder starts from the default of its calendar's owner; one kept keeps its own channels", async () => {
  const { folderId, accountId } = await memory.createFolder();
  const itemId = await memory.createItem(folderId);
  await writeEventSchedule(memory.database, itemId, schedule([600]));
  await setReminderDefault(memory.database, accountId, ["application", "device"]);
  await writeEventSchedule(memory.database, itemId, schedule([600, 0]));
  expect((await readReminderChannels(memory.database, [itemId])).get(itemId)).toEqual([
    { offsetSeconds: 0, channels: ["application", "device"] },
    { offsetSeconds: 600, channels: ["contact"] },
  ]);
});

test("deleting the account deletes its default", async () => {
  const { accountId } = await memory.createFolder();
  await setReminderDefault(memory.database, accountId, ["device"]);
  await memory.database
    .deleteFrom("account.account" as never)
    .where("id" as never, "=", accountId as never)
    .execute();
  expect(await readReminderDefault(memory.database, accountId)).toEqual(["contact"]);
});
