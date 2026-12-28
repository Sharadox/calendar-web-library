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
        "0003-event-reminder-channel",
      ]);
      expect(await migrateEvent(memory.database, { schema: "calendar" })).toEqual([]);
      const { rows } = await sql<{ table_name: string }>`select table_name from information_schema.tables
      where table_schema = 'calendar' and (table_name like 'event%' or table_name like 'device%')
      order by table_name`.execute(memory.database);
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

test(
  "leaves reminders made before the channels to each member's default, and gives earlier deliveries the contact channel",
  { timeout: 120_000 },
  async () => {
    const { migrate } = await import("@sharadox/database-web-library/migration");
    const { createEventMigrations, EVENT_MIGRATION_TABLE } =
      await import("@sharadox/calendar-web-library/event-migration");
    const memory = await createTestFolderDatabase({ schema: "calendar" });
    try {
      await sql`select set_config('search_path', 'calendar, public', false)`.execute(memory.database);
      const options = { table: EVENT_MIGRATION_TABLE };
      await migrate(memory.database, createEventMigrations({ schema: "calendar" }).slice(0, 2), options);
      const accountId = await memory.createAccount();
      const folderId = await memory.database.transaction().execute(async (transaction) => {
        const { rows } = await sql<{ id: string }>`insert into folder
          (metadata_ciphertext, metadata_signature, metadata_signing_public_key) values ('e2e1.a.b.c', 's', 'k')
          returning id`.execute(transaction);
        await sql`insert into folder_owner (folder_id, account_id) values (${rows[0]!.id}, ${accountId})`.execute(
          transaction,
        );
        await sql`insert into folder_key (folder_id, generation) values (${rows[0]!.id}, 1)`.execute(transaction);
        return rows[0]!.id;
      });
      const { rows: items } = await sql<{ id: string }>`insert into item (folder_id) values (${folderId})
        returning id`.execute(memory.database);
      const { rows: reminders } = await sql<{ id: string }>`insert into event_reminder (item_id, offset_seconds)
        values (${items[0]!.id}, 600) returning id`.execute(memory.database);
      await sql`insert into event_reminder_delivery (event_reminder_id, occurrence_starts_at, account_id)
        values (${reminders[0]!.id}, '2027-01-04T10:00:00Z', ${accountId})`.execute(memory.database);
      expect(await migrate(memory.database, createEventMigrations({ schema: "calendar" }), options)).toEqual([
        "0003-event-reminder-channel",
      ]);
      const count = async (table: string) =>
        (await sql<{ count: number }>`select count(*)::int as count from ${sql.table(table)}`.execute(memory.database))
          .rows[0]!.count;
      // No member chose yet: each falls back to their default, Contact Communication until they choose.
      expect(await count("event_reminder_contact")).toBe(0);
      expect(await count("event_reminder_application")).toBe(0);
      expect(await count("event_reminder_device")).toBe(0);
      expect(await count("event_reminder_delivery_contact")).toBe(1);
      expect(await count("event_reminder_delivery_application")).toBe(0);
      // A reminder without channel rows is fine now (its members' defaults), and a member's choice is theirs alone.
      const { rows: added } = await sql<{ id: string }>`insert into event_reminder (item_id, offset_seconds)
        values (${items[0]!.id}, 0) returning id`.execute(memory.database);
      await sql`insert into event_reminder_device (event_reminder_id, account_id)
        values (${added[0]!.id}, ${accountId})`.execute(memory.database);
      await expect(
        sql`insert into event_reminder_device (event_reminder_id, account_id)
          values (${added[0]!.id}, ${accountId})`.execute(memory.database),
      ).rejects.toThrow(/event_reminder_device_key/);
      await sql`delete from account.account where id = ${accountId}`.execute(memory.database);
      expect(await count("event_reminder_device")).toBe(0);
    } finally {
      await memory.close();
    }
  },
);
