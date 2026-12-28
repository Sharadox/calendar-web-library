import type { Kysely } from "kysely";
import type { EventDatabase } from "@sharadox/calendar-web-library/event-database/type";
import type { ReminderChannel } from "@sharadox/calendar-web-library/reminder-channel/type";
import {
  checkReminderChannels,
  inTransaction,
  REMINDER_CHANNELS,
  writeChannelRows,
} from "@sharadox/calendar-web-library/reminder-channel";

/**
 * Sets the channels an account's new reminders start from (Calendar's settings): any mix of the three, at least one
 * (`checkReminderChannels`). Reminders already made keep theirs.
 *
 * @example
 * await setReminderDefault(database, accountId, ["application", "device"]);
 */
export async function setReminderDefault(
  database: Kysely<EventDatabase>,
  accountId: string,
  channels: readonly ReminderChannel[],
): Promise<void> {
  const chosen = checkReminderChannels(channels);
  await inTransaction(database, (transaction) =>
    writeChannelRows(transaction, {
      prefix: "event_reminder_default",
      column: "account_id",
      id: accountId,
      channels: chosen,
    }),
  );
}

/**
 * The channels an account's new reminders start from, in `REMINDER_CHANNELS`' order: Contact Communication only until
 * it chooses (`setReminderDefault`).
 *
 * @example
 * await readReminderDefault(database, accountId); // ["contact"]
 */
export async function readReminderDefault(
  database: Kysely<EventDatabase>,
  accountId: string,
): Promise<ReminderChannel[]> {
  const chosen: ReminderChannel[] = [];
  for (const channel of REMINDER_CHANNELS) {
    const row = await database
      .selectFrom(`event_reminder_default_${channel}`)
      .select("id")
      .where("account_id", "=", accountId)
      .executeTakeFirst();
    if (row) chosen.push(channel);
  }
  return chosen.length === 0 ? ["contact"] : chosen;
}
