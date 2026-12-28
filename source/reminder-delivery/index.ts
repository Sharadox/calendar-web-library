import { sql, type Kysely } from "kysely";
import type { EventDatabase } from "@sharadox/calendar-web-library/event-database/type";
import type { ReminderDelivery, ReminderOccurrence } from "@sharadox/calendar-web-library/reminder-delivery/type";

/**
 * Records that one member got a reminder for one occurrence by one channel (`contact` unless told), once the channel
 * accepted it for them. Answers true when this call recorded it, false when it already was. A retry after a failure
 * part way through the members or channels then skips those already done (`listReminderDeliveries`), so no channel is
 * ever repeated. One delivery row per member and occurrence, with a row per channel done.
 *
 * @example
 * if ((await send(accountId)) === "done") await markReminderDelivered(database, { eventReminderId, occurrenceStartsAt, accountId, channel: "device" });
 */
export async function markReminderDelivered(
  database: Kysely<EventDatabase>,
  { eventReminderId, occurrenceStartsAt, accountId, channel = "contact" }: ReminderDelivery,
): Promise<boolean> {
  const startsAt = new Date(occurrenceStartsAt);
  // One statement: the delivery (new, or the one already there) and its channel, so the commit's check that every
  // delivery has a channel always holds.
  const { rows } = await sql<{ id: string }>`with added as (
      insert into event_reminder_delivery (event_reminder_id, occurrence_starts_at, account_id)
      values (${eventReminderId}, ${startsAt}, ${accountId})
      on conflict (event_reminder_id, occurrence_starts_at, account_id) do nothing returning id
    ), delivery as (
      select id from added
      union all
      select id from event_reminder_delivery
      where event_reminder_id = ${eventReminderId} and occurrence_starts_at = ${startsAt} and account_id = ${accountId}
    )
    insert into ${sql.table(`event_reminder_delivery_${channel}`)} (event_reminder_delivery_id)
    select id from delivery limit 1
    on conflict (event_reminder_delivery_id) do nothing returning id`.execute(database);
  return rows.length > 0;
}

/**
 * The account ids that already got a reminder for one occurrence by one channel (`contact` unless told:
 * `markReminderDelivered`).
 *
 * @example
 * const done = await listReminderDeliveries(database, { eventReminderId, occurrenceStartsAt, channel: "device" });
 * const waiting = due.accountIds.filter((accountId) => !done.has(accountId));
 */
export async function listReminderDeliveries(
  database: Kysely<EventDatabase>,
  { eventReminderId, occurrenceStartsAt, channel = "contact" }: ReminderOccurrence,
): Promise<Set<string>> {
  // Any channel's table has the same shape: typed as the contact one's.
  const table = `event_reminder_delivery_${channel}` as "event_reminder_delivery_contact";
  const rows = await database
    .selectFrom("event_reminder_delivery")
    .innerJoin(table, `${table}.event_reminder_delivery_id`, "event_reminder_delivery.id")
    .select("event_reminder_delivery.account_id")
    .where("event_reminder_delivery.event_reminder_id", "=", eventReminderId)
    .where("event_reminder_delivery.occurrence_starts_at", "=", new Date(occurrenceStartsAt))
    .execute();
  return new Set(rows.map(({ account_id }) => account_id));
}
