import { sql } from "kysely";
import { expect, test } from "vitest";
import { createTestFolderDatabase } from "@sharadox/encrypted-folder-web-library/test-folder-database";
import { migrateEvent } from "@sharadox/calendar-web-library/event-migrate";
import { EVENT_TABLES } from "@sharadox/calendar-web-library/event-migration";

test(
  "migrates the events' tables into the schema once, and leaves the search path as it found it",
  { timeout: 120_000 },
  async () => {
    const memory = await createTestFolderDatabase({ schema: "calendar" });
    try {
      await sql`select set_config('search_path', 'public', false)`.execute(memory.database);
      expect(await migrateEvent(memory.database, { schema: "calendar" })).toEqual([
        "0001-event",
        "0002-event-reminder-delivery",
      ]);
      expect(await migrateEvent(memory.database, { schema: "calendar" })).toEqual([]);
      const { rows } = await sql<{ table_name: string }>`select table_name from information_schema.tables
      where table_schema = 'calendar' and table_name like 'event%' order by table_name`.execute(memory.database);
      expect(rows.map(({ table_name }) => table_name)).toEqual([...EVENT_TABLES, "event_migration"].sort());
      const path = await sql<{ path: string }>`select current_setting('search_path') as path`.execute(memory.database);
      expect(path.rows[0]!.path).toBe("public");
    } finally {
      await memory.close();
    }
  },
);

test(
  "deleting the account that owns a calendar deletes the calendar, its events and their readable times",
  { timeout: 120_000 },
  async () => {
    const { createTestEventDatabase } = await import("@sharadox/calendar-web-library/test-event-database");
    const { writeEventSchedule } = await import("@sharadox/calendar-web-library/event-schedule-store");
    const memory = await createTestEventDatabase();
    try {
      const { folderId, accountId } = await memory.createFolder();
      const itemId = await memory.createItem(folderId);
      await writeEventSchedule(memory.database, itemId, {
        start: "2027-07-05T13:00:00Z",
        end: "2027-07-05T14:00:00Z",
        timeZone: "Europe/Lisbon",
        allDay: false,
        rule: "FREQ=WEEKLY",
        exclusions: ["2027-07-12T13:00:00Z"],
        reminders: [600],
      });
      const count = async (table: string) =>
        (
          await sql<{ count: number }>`select count(*)::int as count from ${sql.table(`calendar.${table}`)}`.execute(
            memory.database,
          )
        ).rows[0]!.count;
      expect([await count("folder"), await count("event_time")]).toEqual([1, 1]);
      await sql`delete from account.account where id = ${accountId}`.execute(memory.database);
      for (const table of [
        "folder",
        "item",
        "event_time",
        "event_recurrence",
        "event_recurrence_exclusion",
        "event_reminder",
      ])
        expect({ table, count: await count(table) }).toEqual({ table, count: 0 });
    } finally {
      await memory.close();
    }
  },
);
