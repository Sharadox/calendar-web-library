import { afterAll, beforeAll, expect, test } from "vitest";
import { calendarReadable } from "@sharadox/calendar-web-library/calendar-readable";
import { createTestEventDatabase } from "@sharadox/calendar-web-library/test-event-database";
import type { TestEventDatabase } from "@sharadox/calendar-web-library/test-event-database/type";
import { migrateEvent } from "@sharadox/calendar-web-library/event-migrate";
import { createTestFolderApi } from "@sharadox/encrypted-folder-web-library/test-folder-api";
import { createItem } from "@sharadox/encrypted-folder-web-library/item-create";
import { readItem } from "@sharadox/encrypted-folder-web-library/item-read";
import { writeItem } from "@sharadox/encrypted-folder-web-library/item-write";
import { listItems } from "@sharadox/encrypted-folder-web-library/item-list";
import type { FolderReadableHook } from "@sharadox/encrypted-folder-web-library/folder-context/type";

let memory: TestEventDatabase;
beforeAll(async () => {
  memory = await createTestEventDatabase();
}, 120_000);
afterAll(() => memory.close());

const schedule = {
  start: "2027-01-04T10:00:00Z",
  end: "2027-01-04T11:00:00Z",
  timeZone: "Europe/Lisbon",
  allDay: false,
  rule: "FREQ=DAILY;COUNT=2",
  exclusions: [],
  reminders: [600],
};

test("checks that an item's readable part is an event schedule this library expands", () => {
  expect(calendarReadable.check(schedule)).toBe(true);
  expect(calendarReadable.check({ ...schedule, rule: "FREQ=HOURLY" })).toBe(false);
  expect(calendarReadable.check({ startsAt: "never" })).toBe(false);
  expect(calendarReadable.check(null)).toBe(false);
});

test("writes the schedule inside the item's transaction, and reads it back by item", async () => {
  const { folderId } = await memory.createFolder();
  const itemId = await memory.createItem(folderId);
  await memory.database
    .transaction()
    .execute((transaction) => calendarReadable.write(transaction as never, itemId, schedule));
  expect(await calendarReadable.read(memory.database as never, [itemId])).toEqual(new Map([[itemId, schedule]]));
  await expect(
    memory.database.transaction().execute(async (transaction) => {
      await calendarReadable.write(transaction as never, itemId, { ...schedule, rule: null });
      throw new Error("the item's change failed");
    }),
  ).rejects.toThrow("the item's change failed");
  expect((await calendarReadable.read(memory.database as never, [itemId])).get(itemId)).toEqual(schedule);
  await expect(calendarReadable.write(memory.database as never, itemId, { start: "soon" })).rejects.toThrow();
});

test("the schedule goes with its item", async () => {
  const { folderId } = await memory.createFolder();
  const itemId = await memory.createItem(folderId);
  await calendarReadable.write(memory.database as never, itemId, schedule);
  await memory.database.deleteFrom("item").where("id", "=", itemId).execute();
  expect(await calendarReadable.read(memory.database as never, [itemId])).toEqual(new Map());
});

test(
  "works as encrypted-folder-web-library's readable hook, end to end through its item handlers",
  { timeout: 120_000 },
  async () => {
    const api = await createTestFolderApi();
    try {
      await migrateEvent(api.memory.database, { schema: api.memory.schema });
      const hook: FolderReadableHook = calendarReadable;
      const ana = await api.addAccount("ana");
      const folderId = await api.createFolder(ana);
      const context = { ...api.context(ana), readable: hook };
      const body = api.itemBody(ana, folderId);
      expect((await createItem(context, { ...body, readable: schedule })).status).toBe(200);
      expect(
        (await createItem(context, { ...api.itemBody(ana, folderId), readable: { ...schedule, rule: "FREQ=HOURLY" } }))
          .status,
      ).toBe(400);
      const read = await readItem(context, { item: body.id });
      expect(read.body).toMatchObject({ id: body.id, readable: schedule });
      const moved = { ...schedule, start: "2027-01-05T10:00:00Z", end: "2027-01-05T11:00:00Z" };
      expect(
        (
          await writeItem(context, {
            itemId: body.id,
            generation: 1,
            version: api.version(ana, "second"),
            readable: moved,
          })
        ).status,
      ).toBe(200);
      const page = await listItems(context, { folder: folderId });
      expect((page.body as { items: { readable?: unknown }[] }).items[0]!.readable).toEqual(moved);
    } finally {
      await api.close();
    }
  },
);
