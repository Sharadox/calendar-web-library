import { sql, type Kysely, type Transaction } from "kysely";
import type { EventDatabase } from "@sharadox/calendar-web-library/event-database/type";
import type {
  ReminderChannel,
  ReminderChannelSet,
  ReminderChannelSetOptions,
} from "@sharadox/calendar-web-library/reminder-channel/type";

/** The channels, in the order they are always listed. */
export const REMINDER_CHANNELS: readonly ReminderChannel[] = ["contact", "application", "device"];

/**
 * A choice of channels as stored: each known, once, in `REMINDER_CHANNELS`' order. Throws for none at all (a reminder,
 * or a default, that reaches no one) or an unknown one.
 *
 * @example
 * checkReminderChannels(["device", "contact"]); // ["contact", "device"]
 */
export function checkReminderChannels(channels: readonly ReminderChannel[]): ReminderChannel[] {
  for (const channel of channels)
    if (!REMINDER_CHANNELS.includes(channel)) throw new Error("reminder-channel: an unknown channel");
  if (channels.length === 0) throw new Error("reminder-channel: a reminder needs at least one channel");
  return REMINDER_CHANNELS.filter((channel) => channels.includes(channel));
}

/**
 * Runs `work` in the caller's transaction, or in a new one, so several statements land together.
 *
 * @example
 * await inTransaction(database, (transaction) => writeChannelRows(transaction, { … }));
 */
export function inTransaction<Result>(
  database: Kysely<EventDatabase>,
  work: (transaction: Kysely<EventDatabase>) => Promise<Result>,
): Promise<Result> {
  return database.isTransaction
    ? work(database)
    : database.transaction().execute((transaction: Transaction<EventDatabase>) => work(transaction));
}

/**
 * Inserts the chosen rows and deletes the others among a thing's channel tables (`<prefix>_<channel>`). Run it inside a
 * transaction (`inTransaction`): the commit's check then sees the new set whole.
 *
 * @example
 * await writeChannelRows(transaction, { prefix: "event_reminder", column: "event_reminder_id", id, channels: ["device"] });
 */
export async function writeChannelRows(
  database: Kysely<EventDatabase>,
  { prefix, column, id, channels }: { prefix: string; column: string; id: string; channels: ReminderChannel[] },
): Promise<void> {
  for (const channel of REMINDER_CHANNELS) {
    const table = sql.table(`${prefix}_${channel}`);
    if (channels.includes(channel))
      await sql`insert into ${table} (${sql.ref(column)}) values (${id}) on conflict (${sql.ref(column)}) do nothing`.execute(
        database,
      );
    else await sql`delete from ${table} where ${sql.ref(column)} = ${id}`.execute(database);
  }
}

/**
 * The channels of the given reminders (`event_reminder` ids), by id, each in `REMINDER_CHANNELS`' order.
 *
 * @example
 * (await readChannelsByReminder(database, [eventReminderId])).get(eventReminderId); // ["contact"]
 */
export async function readChannelsByReminder(
  database: Kysely<EventDatabase>,
  eventReminderIds: string[],
): Promise<Map<string, ReminderChannel[]>> {
  const found = new Map<string, ReminderChannel[]>(eventReminderIds.map((id) => [id, []]));
  if (eventReminderIds.length === 0) return found;
  for (const channel of REMINDER_CHANNELS) {
    const rows = await database
      .selectFrom(`event_reminder_${channel}`)
      .select("event_reminder_id")
      .where("event_reminder_id", "in", eventReminderIds)
      .execute();
    for (const { event_reminder_id } of rows) found.get(event_reminder_id)!.push(channel);
  }
  return found;
}

/**
 * Sets how one of an event's reminders reaches people from now on: any mix of the three channels, at least one
 * (`checkReminderChannels`). Answers false when the event has no such reminder. The site checks first that the caller
 * may write the event.
 *
 * @example
 * await setReminderChannels(database, { itemId, offsetSeconds: 600, channels: ["application", "device"] });
 */
export async function setReminderChannels(
  database: Kysely<EventDatabase>,
  { itemId, offsetSeconds, channels }: ReminderChannelSetOptions,
): Promise<boolean> {
  const chosen = checkReminderChannels(channels);
  return inTransaction(database, async (transaction) => {
    const reminder = await transaction
      .selectFrom("event_reminder")
      .select("id")
      .where("item_id", "=", itemId)
      .where("offset_seconds", "=", offsetSeconds)
      .executeTakeFirst();
    if (!reminder) return false;
    await writeChannelRows(transaction, {
      prefix: "event_reminder",
      column: "event_reminder_id",
      id: reminder.id,
      channels: chosen,
    });
    return true;
  });
}

/**
 * The reminders of the given events with their channels, by item id (events without reminders left out), smallest
 * offset first.
 *
 * @example
 * (await readReminderChannels(database, [itemId])).get(itemId); // [{ offsetSeconds: 600, channels: ["contact"] }]
 */
export async function readReminderChannels(
  database: Kysely<EventDatabase>,
  itemIds: string[],
): Promise<Map<string, ReminderChannelSet[]>> {
  const found = new Map<string, ReminderChannelSet[]>();
  if (itemIds.length === 0) return found;
  const reminders = await database
    .selectFrom("event_reminder")
    .select(["id", "item_id", "offset_seconds"])
    .where("item_id", "in", itemIds)
    .orderBy("offset_seconds")
    .execute();
  const channels = await readChannelsByReminder(
    database,
    reminders.map(({ id }) => id),
  );
  for (const { id, item_id, offset_seconds } of reminders)
    found.set(item_id, [...(found.get(item_id) ?? []), { offsetSeconds: offset_seconds, channels: channels.get(id)! }]);
  return found;
}
