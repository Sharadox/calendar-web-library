import type { Kysely } from "kysely";
import type { EventDatabase } from "@sharadox/calendar-web-library/event-database/type";
import type { ReminderChannel } from "@sharadox/calendar-web-library/reminder-channel/type";
import {
  checkReminderChannels,
  inTransaction,
  readDefaultsByAccount,
  writeChannelRows,
} from "@sharadox/calendar-web-library/reminder-channel";

/**
 * Sets an account's default channels (Calendar's settings): how every reminder it made no choice for reaches it, any
 * mix of the three, at least one (`checkReminderChannels`). Reminders it chose for keep its choice.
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
      key: { account_id: accountId },
      channels: chosen,
    }),
  );
}

/**
 * An account's default channels, in `REMINDER_CHANNELS`' order: Contact Communication only until it chooses
 * (`setReminderDefault`).
 *
 * @example
 * await readReminderDefault(database, accountId); // ["contact"]
 */
export async function readReminderDefault(
  database: Kysely<EventDatabase>,
  accountId: string,
): Promise<ReminderChannel[]> {
  return (await readDefaultsByAccount(database, [accountId])).get(accountId)!;
}
