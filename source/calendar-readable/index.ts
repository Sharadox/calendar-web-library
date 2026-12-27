import type { Kysely } from "kysely";
import type { FolderReadableHook } from "@sharadox/encrypted-folder-web-library/folder-context/type";
import { checkEventSchedule, isEventSchedule } from "@sharadox/calendar-web-library/event-schedule-check";
import { readEventSchedules, writeEventSchedule } from "@sharadox/calendar-web-library/event-schedule-store";
import type { EventDatabase } from "@sharadox/calendar-web-library/event-database/type";

/** The folder library's database is the calendar's too: the event tables sit beside its own in the same schema. */
const eventDatabase = (database: unknown) => database as Kysely<EventDatabase>;

/**
 * The calendar's FolderContext `readable` hook for encrypted-folder-web-library: an item's readable part is its
 * event's `EventSchedule` (checked with `isEventSchedule`, a rule included), stored in the event tables
 * (`writeEventSchedule`, inside the item's own transaction) and read back with `readEventSchedules`. Run
 * `migrateEvent` after `migrateFolder` first.
 *
 * @example
 * const context: FolderContext = { database, identity, readPublicKeys, readable: calendarReadable };
 */
export const calendarReadable: FolderReadableHook = {
  check: isEventSchedule,
  write: async (transaction, itemId, readable) =>
    writeEventSchedule(eventDatabase(transaction), itemId, checkEventSchedule(readable)),
  read: (database, itemIds) => readEventSchedules(eventDatabase(database), itemIds),
};
