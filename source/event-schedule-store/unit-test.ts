import { afterAll, beforeAll, expect, test } from "vitest";
import { createTestEventDatabase } from "@sharadox/calendar-web-library/test-event-database";
import {
  readEventRange,
  readEventSchedules,
  writeEventSchedule,
} from "@sharadox/calendar-web-library/event-schedule-store";
import type { TestEventDatabase } from "@sharadox/calendar-web-library/test-event-database/type";
import type { EventSchedule } from "@sharadox/calendar-web-library/event-schedule/type";

let memory: TestEventDatabase;
beforeAll(async () => {
  memory = await createTestEventDatabase();
}, 120_000);
afterAll(() => memory.close());

const weekly: EventSchedule = {
  start: "2027-01-04T10:00:00Z",
  end: "2027-01-04T11:00:00Z",
  timeZone: "Europe/Lisbon",
  allDay: false,
  rule: "FREQ=WEEKLY;COUNT=4",
  exclusions: ["2027-01-18T10:00:00Z", "2027-01-11T10:00:00Z"],
  reminders: [600, 0],
};
const holiday: EventSchedule = {
  start: "2027-04-25",
  end: "2027-04-26",
  timeZone: "Europe/Lisbon",
  allDay: true,
  rule: null,
  exclusions: [],
  reminders: [],
};

test("writes a schedule's rows and reads the same schedule back, sorted", async () => {
  const { folderId } = await memory.createFolder();
  const one = await memory.createItem(folderId);
  const two = await memory.createItem(folderId);
  const three = await memory.createItem(folderId);
  await writeEventSchedule(memory.database, one, weekly);
  await writeEventSchedule(memory.database, two, holiday);
  await writeEventSchedule(memory.database, two, { ...holiday, rule: "FREQ=YEARLY", exclusions: ["2028-04-25"] });
  const schedules = await readEventSchedules(memory.database, [one, two, three]);
  expect(schedules.get(one)).toEqual({
    ...weekly,
    exclusions: ["2027-01-11T10:00:00Z", "2027-01-18T10:00:00Z"],
    reminders: [0, 600],
  });
  expect(schedules.get(two)).toEqual({ ...holiday, rule: "FREQ=YEARLY", exclusions: ["2028-04-25"] });
  expect(schedules.has(three)).toBe(false);
  expect(await readEventSchedules(memory.database, [])).toEqual(new Map());
  const end = await memory.database
    .selectFrom("event_recurrence_end")
    .select("ends_at")
    .where("item_id", "=", one)
    .executeTakeFirstOrThrow();
  expect(end.ends_at.toISOString()).toBe("2027-01-25T11:00:00.000Z");
  const forever = await memory.database
    .selectFrom("event_recurrence_end")
    .select("id")
    .where("item_id", "=", two)
    .execute();
  expect(forever).toEqual([]);
});

test("keeps reminders that stay, so their sent records stay; drops the rest with theirs", async () => {
  const { folderId } = await memory.createFolder();
  const itemId = await memory.createItem(folderId);
  await writeEventSchedule(memory.database, itemId, weekly);
  const kept = await memory.database
    .selectFrom("event_reminder")
    .select("id")
    .where("item_id", "=", itemId)
    .where("offset_seconds", "=", 600)
    .executeTakeFirstOrThrow();
  const dropped = await memory.database
    .selectFrom("event_reminder")
    .select("id")
    .where("item_id", "=", itemId)
    .where("offset_seconds", "=", 0)
    .executeTakeFirstOrThrow();
  for (const id of [kept.id, dropped.id])
    await memory.database
      .insertInto("event_reminder_sent")
      .values({ event_reminder_id: id, occurrence_starts_at: new Date(weekly.start) })
      .execute();
  await writeEventSchedule(memory.database, itemId, { ...weekly, reminders: [600, 3_600] });
  const reminders = await memory.database
    .selectFrom("event_reminder")
    .select(["id", "offset_seconds"])
    .where("item_id", "=", itemId)
    .orderBy("offset_seconds")
    .execute();
  expect(reminders.map(({ offset_seconds }) => offset_seconds)).toEqual([600, 3_600]);
  expect(reminders[0]!.id).toBe(kept.id);
  const sent = await memory.database.selectFrom("event_reminder_sent").select("event_reminder_id").execute();
  expect(sent.map(({ event_reminder_id }) => event_reminder_id)).toContain(kept.id);
  expect(sent.map(({ event_reminder_id }) => event_reminder_id)).not.toContain(dropped.id);
  await writeEventSchedule(memory.database, itemId, { ...weekly, reminders: [] });
  expect((await readEventSchedules(memory.database, [itemId])).get(itemId)!.reminders).toEqual([]);
});

test("reads the events that may touch a range, from the folders asked, not in the trash", async () => {
  const { folderId } = await memory.createFolder();
  const other = (await memory.createFolder()).folderId;
  const make = async (schedule: EventSchedule, folder = folderId) => {
    const itemId = await memory.createItem(folder);
    await writeEventSchedule(memory.database, itemId, schedule);
    return itemId;
  };
  const once = (start: string, end: string): EventSchedule => ({
    ...weekly,
    start,
    end,
    rule: null,
    exclusions: [],
    reminders: [],
  });
  const inside = await make(once("2027-03-10T10:00:00Z", "2027-03-10T11:00:00Z"));
  const before = await make(once("2027-02-01T10:00:00Z", "2027-02-01T11:00:00Z"));
  const after = await make(once("2027-04-10T10:00:00Z", "2027-04-10T11:00:00Z"));
  const across = await make(once("2027-02-27T10:00:00Z", "2027-03-02T11:00:00Z"));
  const repeating = await make({ ...weekly, rule: "FREQ=WEEKLY", exclusions: [] });
  const ended = await make({ ...weekly, exclusions: [] });
  const allDay = await make({ ...holiday, start: "2027-02-28", end: "2027-03-01" });
  const elsewhere = await make(once("2027-03-10T10:00:00Z", "2027-03-10T11:00:00Z"), other);
  const trashed = await make(once("2027-03-11T10:00:00Z", "2027-03-11T11:00:00Z"));
  await memory.trashItem(trashed);
  const range = { from: "2027-03-01T00:00:00Z", to: "2027-04-01T00:00:00Z" };
  const found = await readEventRange(memory.database, { folderIds: [folderId], ...range });
  expect(found.map(({ itemId }) => itemId).sort()).toEqual([inside, across, repeating, allDay].sort());
  expect(found.find(({ itemId }) => itemId === inside)).toEqual({
    itemId: inside,
    folderId,
    schedule: once("2027-03-10T10:00:00Z", "2027-03-10T11:00:00Z"),
  });
  expect([before, after, ended, elsewhere, trashed].some((id) => found.some(({ itemId }) => itemId === id))).toBe(
    false,
  );
  expect((await readEventRange(memory.database, { folderIds: [folderId, other], ...range })).length).toBe(5);
  expect(await readEventRange(memory.database, { folderIds: [], ...range })).toEqual([]);
});

test("records who wrote the rows in the audit columns", async () => {
  const actorId = await memory.setActor();
  const { folderId } = await memory.createFolder();
  const itemId = await memory.createItem(folderId);
  await writeEventSchedule(memory.database, itemId, holiday);
  const row = await memory.database
    .selectFrom("event_time")
    .select(["created_by", "last_updated_at"])
    .where("item_id", "=", itemId)
    .executeTakeFirstOrThrow();
  expect(row).toEqual({ created_by: actorId, last_updated_at: null });
});
