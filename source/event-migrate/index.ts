import { sql, type Kysely } from "kysely";
import { migrate } from "@sharadox/database-web-library/migration";
import { checkIdentifier } from "@sharadox/database-web-library/identifier";
import { createEventMigrations, EVENT_MIGRATION_TABLE } from "@sharadox/calendar-web-library/event-migration";
import type { EventMigrationOptions } from "@sharadox/calendar-web-library/event-migration/type";

/**
 * Brings the events' readable tables up to date in a product's schema, after encrypted-folder-web-library's
 * `migrateFolder`: forward only, in one transaction behind a lock, refusing an edited or removed migration, recorded
 * in `<schema>.event_migration`. It runs on one connection with the schema first in its search path, then puts that
 * connection's search path back. Returns the names it applied. Run it as a deploy step.
 *
 * @example
 * await migrateFolder(database, { schema: "calendar" });
 * await migrateEvent(database, { schema: "calendar" }); // ["0001-event", "0002-event-reminder-delivery", "0003-event-reminder-channel"], or [] when up to date
 */
export async function migrateEvent<Schema>(
  database: Kysely<Schema>,
  options: EventMigrationOptions,
): Promise<string[]> {
  const schema = checkIdentifier(options.schema, "schema");
  return database.connection().execute(async (connection) => {
    const { rows } = await sql<{ path: string }>`select current_setting('search_path') as path`.execute(connection);
    try {
      await sql`select set_config('search_path', ${`${schema}, public`}, false)`.execute(connection);
      return await migrate(connection, createEventMigrations(options), { table: EVENT_MIGRATION_TABLE });
    } finally {
      await sql`select set_config('search_path', ${rows[0]!.path}, false)`.execute(connection);
    }
  });
}
