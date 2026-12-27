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
      expect(await migrateEvent(memory.database, { schema: "calendar" })).toEqual(["0001-event"]);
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
