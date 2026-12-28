import { afterAll, beforeAll, expect, test } from "vitest";
import { listDueReminders } from "@sharadox/calendar-web-library/reminder-due";
import { markReminderSent } from "@sharadox/calendar-web-library/reminder-sent";
import { writeEventSchedule } from "@sharadox/calendar-web-library/event-schedule-store";
import { createTestEventDatabase } from "@sharadox/calendar-web-library/test-event-database";
import type { TestEventDatabase } from "@sharadox/calendar-web-library/test-event-database/type";
import type { EventSchedule } from "@sharadox/calendar-web-library/event-schedule/type";

let memory: TestEventDatabase;
beforeAll(async () => {
  memory = await createTestEventDatabase();
}, 120_000);
afterAll(() => memory.close());

const timed = (start: string, extra: Partial<EventSchedule> = {}): EventSchedule => ({
  start,
  end: new Date(Date.parse(start) + 3_600_000).toISOString().replace(".000Z", "Z"),
  timeZone: "Europe/Lisbon",
  allDay: false,
  rule: null,
  exclusions: [],
  reminders: [600],
  ...extra,
});

const add = async (folderId: string, schedule: EventSchedule) => {
  const itemId = await memory.createItem(folderId);
  await writeEventSchedule(memory.database, itemId, schedule);
  return itemId;
};

test("lists each reminder due in the window, with its occurrence and the folder's accepted accounts", async () => {
  const { folderId, accountId } = await memory.createFolder();
  const friend = await memory.addMember(folderId);
  await memory.addMember(folderId, { invitation: true });
  await memory.addMember(folderId, { former: true });
  await memory.addAccessMember(folderId);
  const dentist = await add(folderId, timed("2027-05-10T14:00:00Z", { reminders: [600, 86_400] }));
  const standup = await add(
    folderId,
    timed("2027-05-03T09:10:00Z", { rule: "FREQ=DAILY", exclusions: ["2027-05-09T09:10:00Z"] }),
  );
  await add(folderId, timed("2027-05-10T20:00:00Z"));
  const trashed = await add(folderId, timed("2027-05-10T14:00:00Z"));
  await memory.trashItem(trashed);
  const window = { from: "2027-05-10T08:00:00Z", to: "2027-05-10T14:00:00Z" };
  const due = await listDueReminders(memory.database, window);
  expect(
    due.map(({ itemId, occurrenceStartsAt, offsetSeconds }) => [itemId, occurrenceStartsAt, offsetSeconds]),
  ).toEqual([
    [standup, "2027-05-10T09:10:00Z", 600],
    [dentist, "2027-05-10T14:00:00Z", 600],
  ]);
  expect(due[1]).toMatchObject({
    folderId,
    remindAt: "2027-05-10T13:50:00Z",
    timeZone: "Europe/Lisbon",
    allDay: false,
    accountIds: [accountId, friend].sort(),
  });
  expect(
    (await listDueReminders(memory.database, { from: "2027-05-09T08:00:00Z", to: "2027-05-09T15:00:00Z" })).map(
      ({ itemId, offsetSeconds }) => [itemId, offsetSeconds],
    ),
  ).toEqual([[dentist, 86_400]]);
});

test("leaves out what was marked sent, and stops at its limit", async () => {
  const { folderId } = await memory.createFolder();
  const itemId = await add(
    folderId,
    timed("2028-01-03T09:00:00Z", { rule: "FREQ=DAILY;COUNT=5", reminders: [0, 300] }),
  );
  const window = { from: "2028-01-03T00:00:00Z", to: "2028-01-06T00:00:00Z" };
  const mine = async (limit?: number) =>
    (await listDueReminders(memory.database, { ...window, limit })).filter((reminder) => reminder.itemId === itemId);
  const due = await mine();
  expect(due).toHaveLength(6);
  await markReminderSent(memory.database, due[0]!);
  const after = await mine();
  expect(after).toHaveLength(5);
  expect(after).not.toContainEqual(due[0]);
  const all = await listDueReminders(memory.database, window);
  expect(await listDueReminders(memory.database, { ...window, limit: 2 })).toEqual(all.slice(0, 2));
  for (const reminder of all) await markReminderSent(memory.database, reminder);
  expect(await listDueReminders(memory.database, window)).toEqual([]);
});

test("reminds of an all-day event from the start of its day in the event's own zone", async () => {
  const { folderId } = await memory.createFolder();
  await add(folderId, {
    start: "2029-04-25",
    end: "2029-04-26",
    timeZone: "Asia/Tokyo",
    allDay: true,
    rule: "FREQ=YEARLY",
    exclusions: [],
    reminders: [3_600],
  });
  const due = await listDueReminders(memory.database, { from: "2029-04-24T13:00:00Z", to: "2029-04-24T15:00:00Z" });
  expect(due.map(({ occurrenceStartsAt, remindAt, allDay }) => [occurrenceStartsAt, remindAt, allDay])).toEqual([
    ["2029-04-24T15:00:00Z", "2029-04-24T14:00:00Z", true],
  ]);
});

test("answers nothing when nothing is due", async () => {
  expect(await listDueReminders(memory.database, { from: "1990-01-01T00:00:00Z", to: "1990-01-02T00:00:00Z" })).toEqual(
    [],
  );
  const { folderId } = await memory.createFolder();
  await add(folderId, timed("2030-06-01T12:00:00Z", { rule: "FREQ=WEEKLY", exclusions: ["2030-06-08T12:00:00Z"] }));
  expect(await listDueReminders(memory.database, { from: "2030-06-08T11:00:00Z", to: "2030-06-08T12:00:00Z" })).toEqual(
    [],
  );
});

test("leaves out an occurrence already under way, and orders reminders due together by id", async () => {
  const { folderId } = await memory.createFolder();
  await add(folderId, timed("2031-01-01T03:00:00Z"));
  expect(await listDueReminders(memory.database, { from: "2031-01-01T02:55:00Z", to: "2031-01-01T03:30:00Z" })).toEqual(
    [],
  );
  await add(folderId, timed("2031-01-01T03:00:00Z"));
  const due = await listDueReminders(memory.database, { from: "2031-01-01T02:00:00Z", to: "2031-01-01T03:00:00Z" });
  expect(due).toHaveLength(2);
  expect(due.map(({ eventReminderId }) => eventReminderId)).toEqual(
    due.map(({ eventReminderId }) => eventReminderId).sort(),
  );
});

test("each due reminder carries each member's channels: their own, else their default, else contact", async () => {
  const { setReminderChannels } = await import("@sharadox/calendar-web-library/reminder-channel");
  const { setReminderDefault } = await import("@sharadox/calendar-web-library/reminder-default");
  const { folderId, accountId } = await memory.createFolder();
  const friend = await memory.addMember(folderId);
  const mixed = await add(folderId, timed("2028-03-01T10:00:00Z", { reminders: [600, 3600] }));
  await setReminderChannels(memory.database, {
    itemId: mixed,
    offsetSeconds: 600,
    accountId,
    channels: ["application", "device"],
  });
  await setReminderDefault(memory.database, friend, ["device"]);
  const due = await listDueReminders(memory.database, { from: "2028-03-01T08:00:00Z", to: "2028-03-01T10:00:00Z" });
  const channels = (members: { accountId: string; channels: string[] }[]) =>
    Object.fromEntries(members.map(({ accountId, channels }) => [accountId, channels]));
  expect(due.map(({ offsetSeconds, members }) => [offsetSeconds, channels(members)])).toEqual([
    [3600, { [accountId]: ["contact"], [friend]: ["device"] }],
    [600, { [accountId]: ["application", "device"], [friend]: ["device"] }],
  ]);
  expect(due[0]!.members.map(({ accountId }) => accountId)).toEqual(due[0]!.accountIds);
});
