import type { Kysely } from "kysely";
import type { EventDatabase } from "@sharadox/calendar-web-library/event-database/type";
import type { ReminderDelivery, ReminderOccurrence } from "@sharadox/calendar-web-library/reminder-delivery/type";

/**
 * Records that one member got a reminder for one occurrence, once the message was accepted for them. Answers true when
 * this call recorded it, false when it already was. A retry after a failure part way through the members then skips
 * those already done (`listReminderDeliveries`).
 *
 * @example
 * if ((await send(accountId)) === "done") await markReminderDelivered(database, { eventReminderId, occurrenceStartsAt, accountId });
 */
export async function markReminderDelivered(
  database: Kysely<EventDatabase>,
  { eventReminderId, occurrenceStartsAt, accountId }: ReminderDelivery,
): Promise<boolean> {
  const inserted = await database
    .insertInto("event_reminder_delivery")
    .values({
      event_reminder_id: eventReminderId,
      occurrence_starts_at: new Date(occurrenceStartsAt),
      account_id: accountId,
    })
    .onConflict((conflict) => conflict.columns(["event_reminder_id", "occurrence_starts_at", "account_id"]).doNothing())
    .returning("id")
    .executeTakeFirst();
  return inserted !== undefined;
}

/**
 * The account ids that already got a reminder for one occurrence (`markReminderDelivered`).
 *
 * @example
 * const done = await listReminderDeliveries(database, { eventReminderId, occurrenceStartsAt });
 * const waiting = due.accountIds.filter((accountId) => !done.has(accountId));
 */
export async function listReminderDeliveries(
  database: Kysely<EventDatabase>,
  { eventReminderId, occurrenceStartsAt }: ReminderOccurrence,
): Promise<Set<string>> {
  const rows = await database
    .selectFrom("event_reminder_delivery")
    .select("account_id")
    .where("event_reminder_id", "=", eventReminderId)
    .where("occurrence_starts_at", "=", new Date(occurrenceStartsAt))
    .execute();
  return new Set(rows.map(({ account_id }) => account_id));
}
