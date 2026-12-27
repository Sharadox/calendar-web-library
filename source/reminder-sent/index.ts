import type { Kysely } from "kysely";
import type { EventDatabase } from "@sharadox/calendar-web-library/event-database/type";

/**
 * Marks a reminder sent for one occurrence, so `listDueReminders` doesn't give it again. Answers true when this call
 * marked it, false when it already was: mark first, and send only on true, so two runs never send it twice.
 *
 * @example
 * if (await markReminderSent(database, { eventReminderId, occurrenceStartsAt })) await send(due);
 */
export async function markReminderSent(
  database: Kysely<EventDatabase>,
  { eventReminderId, occurrenceStartsAt }: { eventReminderId: string; occurrenceStartsAt: string },
): Promise<boolean> {
  const inserted = await database
    .insertInto("event_reminder_sent")
    .values({ event_reminder_id: eventReminderId, occurrence_starts_at: new Date(occurrenceStartsAt) })
    .onConflict((conflict) => conflict.columns(["event_reminder_id", "occurrence_starts_at"]).doNothing())
    .returning("id")
    .executeTakeFirst();
  return inserted !== undefined;
}
