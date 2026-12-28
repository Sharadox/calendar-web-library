import { afterAll, beforeAll, expect, test } from "vitest";
import {
  checkReminderChannels,
  clearReminderChannels,
  readMemberReminderChannels,
  readReminderChannels,
  REMINDER_CHANNELS,
  setReminderChannels,
} from "@sharadox/calendar-web-library/reminder-channel";
import { setReminderDefault } from "@sharadox/calendar-web-library/reminder-default";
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

const reminderId = async (itemId: string, offsetSeconds: number) =>
  (
    await memory.database
      .selectFrom("event_reminder")
      .select("id")
      .where("item_id", "=", itemId)
      .where("offset_seconds", "=", offsetSeconds)
      .executeTakeFirstOrThrow()
  ).id;

test("names the three channels, and checks a choice: at least one, each known, in their order, once", () => {
  expect(REMINDER_CHANNELS).toEqual(["contact", "application", "device"]);
  expect(checkReminderChannels(["device", "contact", "device"])).toEqual(["contact", "device"]);
  expect(() => checkReminderChannels([])).toThrow(/at least one/);
  expect(() => checkReminderChannels(["contact", "pigeon" as never])).toThrow(/channel/);
});

test("a member who chose nothing gets their default: Contact Communication until they set one", async () => {
  const { itemId, accountId } = await makeEvent([600, 0]);
  expect(await readReminderChannels(memory.database, { itemIds: [itemId], accountId })).toEqual(
    new Map([
      [
        itemId,
        [
          { offsetSeconds: 0, channels: ["contact"], own: false },
          { offsetSeconds: 600, channels: ["contact"], own: false },
        ],
      ],
    ]),
  );
  await setReminderDefault(memory.database, accountId, ["application"]);
  expect((await readReminderChannels(memory.database, { itemIds: [itemId], accountId })).get(itemId)![0]).toEqual({
    offsetSeconds: 0,
    channels: ["application"],
    own: false,
  });
  expect(await readReminderChannels(memory.database, { itemIds: [], accountId })).toEqual(new Map());
});

test("each member sets how a reminder reaches them, apart from the others, and it stays when the schedule is written again", async () => {
  const { folderId, itemId, accountId } = await makeEvent([600]);
  const friend = await memory.addMember(folderId);
  expect(
    await setReminderChannels(memory.database, {
      itemId,
      offsetSeconds: 600,
      accountId,
      channels: ["application", "device"],
    }),
  ).toBe(true);
  expect((await readReminderChannels(memory.database, { itemIds: [itemId], accountId })).get(itemId)).toEqual([
    { offsetSeconds: 600, channels: ["application", "device"], own: true },
  ]);
  expect((await readReminderChannels(memory.database, { itemIds: [itemId], accountId: friend })).get(itemId)).toEqual([
    { offsetSeconds: 600, channels: ["contact"], own: false },
  ]);
  await writeEventSchedule(memory.database, itemId, schedule([600, 3600]));
  expect((await readReminderChannels(memory.database, { itemIds: [itemId], accountId })).get(itemId)).toEqual([
    { offsetSeconds: 600, channels: ["application", "device"], own: true },
    { offsetSeconds: 3600, channels: ["contact"], own: false },
  ]);
  await memory.database.transaction().execute(async (transaction) => {
    expect(
      await setReminderChannels(transaction, { itemId, offsetSeconds: 600, accountId, channels: ["device"] }),
    ).toBe(true);
  });
  expect((await readReminderChannels(memory.database, { itemIds: [itemId], accountId })).get(itemId)![0]).toEqual({
    offsetSeconds: 600,
    channels: ["device"],
    own: true,
  });
});

test("refuses an empty choice or a reminder that isn't there; clearing goes back to the default", async () => {
  const { itemId, accountId } = await makeEvent([600]);
  await setReminderChannels(memory.database, { itemId, offsetSeconds: 600, accountId, channels: ["device"] });
  await expect(
    setReminderChannels(memory.database, { itemId, offsetSeconds: 600, accountId, channels: [] }),
  ).rejects.toThrow(/at least one/);
  expect(
    await setReminderChannels(memory.database, { itemId, offsetSeconds: 60, accountId, channels: ["contact"] }),
  ).toBe(false);
  expect(await clearReminderChannels(memory.database, { itemId, offsetSeconds: 600, accountId })).toBe(true);
  expect((await readReminderChannels(memory.database, { itemIds: [itemId], accountId })).get(itemId)).toEqual([
    { offsetSeconds: 600, channels: ["contact"], own: false },
  ]);
  expect(await clearReminderChannels(memory.database, { itemId, offsetSeconds: 60, accountId })).toBe(false);
});

test("reads each member's effective channels for many reminders at once, for the queue", async () => {
  const { folderId, itemId, accountId } = await makeEvent([600, 0]);
  const friend = await memory.addMember(folderId);
  const quiet = await memory.addMember(folderId);
  await setReminderChannels(memory.database, { itemId, offsetSeconds: 600, accountId, channels: ["device"] });
  await setReminderDefault(memory.database, friend, ["application", "device"]);
  const [ten, start] = [await reminderId(itemId, 600), await reminderId(itemId, 0)];
  const effective = await readMemberReminderChannels(memory.database, {
    eventReminderIds: [ten, start],
    accountIds: [accountId, friend, quiet],
  });
  expect(effective.get(ten)).toEqual(
    new Map([
      [accountId, ["device"]],
      [friend, ["application", "device"]],
      [quiet, ["contact"]],
    ]),
  );
  expect(effective.get(start)!.get(accountId)).toEqual(["contact"]);
  expect(await readMemberReminderChannels(memory.database, { eventReminderIds: [], accountIds: [accountId] })).toEqual(
    new Map(),
  );
  expect(await readMemberReminderChannels(memory.database, { eventReminderIds: [ten], accountIds: [] })).toEqual(
    new Map([[ten, new Map()]]),
  );
});

test("an event without reminders has none to read, and the choices go with their reminder", async () => {
  const { itemId, accountId } = await makeEvent([]);
  expect(await readReminderChannels(memory.database, { itemIds: [itemId], accountId })).toEqual(new Map());
  const other = await makeEvent([600]);
  await setReminderChannels(memory.database, {
    itemId: other.itemId,
    offsetSeconds: 600,
    accountId: other.accountId,
    channels: ["device"],
  });
  const id = await reminderId(other.itemId, 600);
  await writeEventSchedule(memory.database, other.itemId, schedule([]));
  expect(
    await memory.database
      .selectFrom("event_reminder_device")
      .select("id")
      .where("event_reminder_id", "=", id)
      .execute(),
  ).toEqual([]);
});
