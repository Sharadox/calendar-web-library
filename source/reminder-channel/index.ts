import { sql, type Kysely, type Transaction } from "kysely";
import type { EventDatabase } from "@sharadox/calendar-web-library/event-database/type";
import type {
  MemberReminderChannelOptions,
  ReminderChannel,
  ReminderChannelReadOptions,
  ReminderChannelSet,
  ReminderChannelSetOptions,
  ReminderMemberOptions,
} from "@sharadox/calendar-web-library/reminder-channel/type";

/** The channels, in the order they are always listed. */
export const REMINDER_CHANNELS: readonly ReminderChannel[] = ["contact", "application", "device"];

/** What a member who chose nothing, with no default either, gets: Contact Communication, as before channels. */
const FALLBACK: readonly ReminderChannel[] = ["contact"];

/**
 * A choice of channels as stored: each known, once, in `REMINDER_CHANNELS`' order. Throws for none at all (a choice
 * that reaches no one: going back to the default is `clearReminderChannels`) or an unknown one.
 *
 * @example
 * checkReminderChannels(["device", "contact"]); // ["contact", "device"]
 */
export function checkReminderChannels(channels: readonly ReminderChannel[]): ReminderChannel[] {
  for (const channel of channels)
    if (!REMINDER_CHANNELS.includes(channel)) throw new Error("reminder-channel: an unknown channel");
  if (channels.length === 0) throw new Error("reminder-channel: a choice needs at least one channel");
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
 * Inserts the chosen rows and deletes the others among a thing's channel tables (`<prefix>_<channel>`), each row
 * keyed by `key`'s columns (no channels: every row deleted). Run it inside a transaction (`inTransaction`).
 *
 * @example
 * await writeChannelRows(transaction, { prefix: "event_reminder_default", key: { account_id: accountId }, channels: ["device"] });
 */
export async function writeChannelRows(
  database: Kysely<EventDatabase>,
  { prefix, key, channels }: { prefix: string; key: Record<string, string>; channels: readonly ReminderChannel[] },
): Promise<void> {
  const columns = Object.keys(key).map((column) => sql.ref(column));
  const values = Object.values(key).map((value) => sql`${value}`);
  const matches = sql.join(
    Object.entries(key).map(([column, value]) => sql`${sql.ref(column)} = ${value}`),
    sql` and `,
  );
  for (const channel of REMINDER_CHANNELS) {
    const table = sql.table(`${prefix}_${channel}`);
    if (channels.includes(channel))
      await sql`insert into ${table} (${sql.join(columns)}) values (${sql.join(values)})
        on conflict (${sql.join(columns)}) do nothing`.execute(database);
    else await sql`delete from ${table} where ${matches}`.execute(database);
  }
}

/**
 * The default channels of the given accounts (`setReminderDefault`), by account id: Contact Communication for one
 * that chose none.
 *
 * @example
 * (await readDefaultsByAccount(database, [accountId])).get(accountId); // ["contact"]
 */
export async function readDefaultsByAccount(
  database: Kysely<EventDatabase>,
  accountIds: string[],
): Promise<Map<string, ReminderChannel[]>> {
  const chosen = new Map<string, ReminderChannel[]>(accountIds.map((id) => [id, []]));
  if (accountIds.length > 0)
    for (const channel of REMINDER_CHANNELS) {
      const rows = await database
        .selectFrom(`event_reminder_default_${channel}`)
        .select("account_id")
        .where("account_id", "in", accountIds)
        .execute();
      for (const { account_id } of rows) chosen.get(account_id)!.push(channel);
    }
  return new Map(
    [...chosen].map(([accountId, channels]) => [accountId, channels.length > 0 ? channels : [...FALLBACK]]),
  );
}

/** Each member's own choices for the given reminders: reminder id → account id → channels (only those who chose). */
async function readOwnChoices(
  database: Kysely<EventDatabase>,
  eventReminderIds: string[],
  accountIds: string[],
): Promise<Map<string, Map<string, ReminderChannel[]>>> {
  const own = new Map<string, Map<string, ReminderChannel[]>>(eventReminderIds.map((id) => [id, new Map()]));
  for (const channel of REMINDER_CHANNELS) {
    const rows = await database
      .selectFrom(`event_reminder_${channel}`)
      .select(["event_reminder_id", "account_id"])
      .where("event_reminder_id", "in", eventReminderIds)
      .where("account_id", "in", accountIds)
      .execute();
    for (const { event_reminder_id, account_id } of rows) {
      const members = own.get(event_reminder_id)!;
      members.set(account_id, [...(members.get(account_id) ?? []), channel]);
    }
  }
  return own;
}

/** The reminder's id, or undefined when the event has no reminder at that offset. */
async function findReminder(
  database: Kysely<EventDatabase>,
  { itemId, offsetSeconds }: { itemId: string; offsetSeconds: number },
): Promise<string | undefined> {
  const reminder = await database
    .selectFrom("event_reminder")
    .select("id")
    .where("item_id", "=", itemId)
    .where("offset_seconds", "=", offsetSeconds)
    .executeTakeFirst();
  return reminder?.id;
}

/**
 * Sets how one of an event's reminders reaches one member from now on: any mix of the three channels, at least one
 * (`checkReminderChannels`); the other members keep theirs. Answers false when the event has no such reminder. The
 * site checks first that the caller is that member and may read the event.
 *
 * @example
 * await setReminderChannels(database, { itemId, offsetSeconds: 600, accountId, channels: ["application", "device"] });
 */
export async function setReminderChannels(
  database: Kysely<EventDatabase>,
  { itemId, offsetSeconds, accountId, channels }: ReminderChannelSetOptions,
): Promise<boolean> {
  const chosen = checkReminderChannels(channels);
  return inTransaction(database, async (transaction) => {
    const id = await findReminder(transaction, { itemId, offsetSeconds });
    if (id === undefined) return false;
    await writeChannelRows(transaction, {
      prefix: "event_reminder",
      key: { event_reminder_id: id, account_id: accountId },
      channels: chosen,
    });
    return true;
  });
}

/**
 * Forgets one member's own choice for a reminder, so it reaches them by their default again. Answers false when the
 * event has no such reminder.
 *
 * @example
 * await clearReminderChannels(database, { itemId, offsetSeconds: 600, accountId });
 */
export async function clearReminderChannels(
  database: Kysely<EventDatabase>,
  { itemId, offsetSeconds, accountId }: ReminderMemberOptions,
): Promise<boolean> {
  return inTransaction(database, async (transaction) => {
    const id = await findReminder(transaction, { itemId, offsetSeconds });
    if (id === undefined) return false;
    await writeChannelRows(transaction, {
      prefix: "event_reminder",
      key: { event_reminder_id: id, account_id: accountId },
      channels: [],
    });
    return true;
  });
}

/**
 * Each member's effective channels for many reminders at once: their own choice, else their default, else Contact
 * Communication. Reminder id → account id → channels, every pair given present. What the queue reads per member.
 *
 * @example
 * (await readMemberReminderChannels(database, { eventReminderIds: [id], accountIds })).get(id)?.get(accountId); // ["contact"]
 */
export async function readMemberReminderChannels(
  database: Kysely<EventDatabase>,
  { eventReminderIds, accountIds }: MemberReminderChannelOptions,
): Promise<Map<string, Map<string, ReminderChannel[]>>> {
  if (eventReminderIds.length === 0) return new Map();
  if (accountIds.length === 0) return new Map(eventReminderIds.map((id) => [id, new Map()]));
  const own = await readOwnChoices(database, eventReminderIds, accountIds);
  const defaults = await readDefaultsByAccount(database, accountIds);
  return new Map(
    eventReminderIds.map((id) => [
      id,
      new Map(accountIds.map((accountId) => [accountId, own.get(id)!.get(accountId) ?? defaults.get(accountId)!])),
    ]),
  );
}

/**
 * The reminders of the given events with the channels each reaches one member by, by item id (events without
 * reminders left out), smallest offset first: `own` when the member chose them, else their default.
 *
 * @example
 * (await readReminderChannels(database, { itemIds: [itemId], accountId })).get(itemId); // [{ offsetSeconds: 600, channels: ["contact"], own: false }]
 */
export async function readReminderChannels(
  database: Kysely<EventDatabase>,
  { itemIds, accountId }: ReminderChannelReadOptions,
): Promise<Map<string, ReminderChannelSet[]>> {
  const found = new Map<string, ReminderChannelSet[]>();
  if (itemIds.length === 0) return found;
  const reminders = await database
    .selectFrom("event_reminder")
    .select(["id", "item_id", "offset_seconds"])
    .where("item_id", "in", itemIds)
    .orderBy("offset_seconds")
    .execute();
  if (reminders.length === 0) return found;
  const own = await readOwnChoices(
    database,
    reminders.map(({ id }) => id),
    [accountId],
  );
  const fallback = (await readDefaultsByAccount(database, [accountId])).get(accountId)!;
  for (const { id, item_id, offset_seconds } of reminders) {
    const chosen = own.get(id)!.get(accountId);
    found.set(item_id, [
      ...(found.get(item_id) ?? []),
      { offsetSeconds: offset_seconds, channels: chosen ?? fallback, own: chosen !== undefined },
    ]);
  }
  return found;
}
