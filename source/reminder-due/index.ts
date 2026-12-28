import { sql, type Kysely } from "kysely";
import { Temporal } from "@sharadox/calendar-web-library/temporal";
import { expandRecurrence } from "@sharadox/calendar-web-library/recurrence-expand";
import { readEventSchedules } from "@sharadox/calendar-web-library/event-schedule-store";
import { readMemberReminderChannels } from "@sharadox/calendar-web-library/reminder-channel";
import type { EventDatabase } from "@sharadox/calendar-web-library/event-database/type";
import type { DueReminder, DueReminderOptions } from "@sharadox/calendar-web-library/reminder-due/type";

const DAY = 86_400_000;

/** An all-day schedule's dates around an instant range, a day wider on each side. */
const dateRange = (from: number, to: number) => ({
  from: new Date(from - DAY).toISOString().slice(0, 10),
  to: new Date(to + 2 * DAY).toISOString().slice(0, 10),
});

/**
 * Every reminder due in [`from`, `to`) that hasn't been marked sent, earliest first, at most `limit`: each
 * occurrence of each event (recurrences expanded in the event's own zone, exclusions left out, events in the trash
 * skipped) whose start minus the reminder's offset falls in the window, with the folder's accepted member accounts
 * (not invitations, not former members, not artificial-intelligence Accesses), each with the channels it reaches them
 * by (`readMemberReminderChannels`: their own choice, else their default, else Contact Communication). A site
 * runs it every few minutes, marks each with `markReminderSent`, and sends "You have an event at 14:00" without the
 * title, by each channel.
 *
 * @example
 * for (const due of await listDueReminders(database, { from: lastRun, to: now })) {
 *   if (await markReminderSent(database, due)) await send(due);
 * }
 */
export async function listDueReminders(
  database: Kysely<EventDatabase>,
  { from, to, limit = 1_000 }: DueReminderOptions,
): Promise<DueReminder[]> {
  const fromAt = Date.parse(from);
  const toAt = Date.parse(to);
  const earliest = new Date(fromAt - DAY);
  const latest = new Date(toAt + DAY);
  const second = sql`interval '1 second'`;
  const candidates = await database
    .selectFrom("event_reminder")
    .innerJoin("event_time", "event_time.item_id", "event_reminder.item_id")
    .innerJoin("item", "item.id", "event_reminder.item_id")
    .leftJoin("event_recurrence", "event_recurrence.item_id", "event_reminder.item_id")
    .leftJoin("event_recurrence_end", "event_recurrence_end.item_id", "event_reminder.item_id")
    .select([
      "event_reminder.id as eventReminderId",
      "event_reminder.item_id as itemId",
      "event_reminder.offset_seconds as offsetSeconds",
      "item.folder_id as folderId",
    ])
    .where((where) =>
      where.not(
        where.exists(where.selectFrom("item_deleted").select("id").whereRef("item_deleted.item_id", "=", "item.id")),
      ),
    )
    .where(
      sql<boolean>`${sql.ref("event_time.starts_at")} - ${sql.ref("event_reminder.offset_seconds")} * ${second} < ${latest}`,
    )
    .where(
      sql<boolean>`case
        when ${sql.ref("event_recurrence.id")} is null
          then ${sql.ref("event_time.starts_at")} - ${sql.ref("event_reminder.offset_seconds")} * ${second} >= ${earliest}
        when ${sql.ref("event_recurrence_end.id")} is null then true
        else ${sql.ref("event_recurrence_end.ends_at")} - ${sql.ref("event_reminder.offset_seconds")} * ${second} >= ${earliest} end`,
    )
    .execute();
  if (candidates.length === 0) return [];
  const schedules = await readEventSchedules(database, [...new Set(candidates.map(({ itemId }) => itemId))]);

  const due: Omit<DueReminder, "accountIds" | "members">[] = [];
  for (const candidate of candidates) {
    const schedule = schedules.get(candidate.itemId)!;
    const offset = candidate.offsetSeconds * 1000;
    const window = { from: fromAt + offset, to: toAt + offset };
    const range = schedule.allDay
      ? dateRange(window.from, window.to)
      : { from: new Date(window.from).toISOString(), to: new Date(window.to).toISOString() };
    for (const { start } of expandRecurrence(schedule, { ...range, limit: Number.POSITIVE_INFINITY })) {
      const startsAt = schedule.allDay
        ? Temporal.PlainDate.from(start).toZonedDateTime({ timeZone: schedule.timeZone }).epochMilliseconds
        : Date.parse(start);
      const remindAt = startsAt - offset;
      if (remindAt < fromAt || remindAt >= toAt) continue;
      due.push({
        ...candidate,
        occurrenceStartsAt: new Date(startsAt).toISOString(),
        remindAt: new Date(remindAt).toISOString(),
        timeZone: schedule.timeZone,
        allDay: schedule.allDay,
      });
    }
  }
  if (due.length === 0) return [];
  const sent = await database
    .selectFrom("event_reminder_sent")
    .select(["event_reminder_id", "occurrence_starts_at"])
    .where("event_reminder_id", "in", [...new Set(due.map(({ eventReminderId }) => eventReminderId))])
    .execute();
  const sentKeys = new Set(sent.map((row) => `${row.event_reminder_id} ${row.occurrence_starts_at.toISOString()}`));
  const waiting = due
    .filter(({ eventReminderId, occurrenceStartsAt }) => !sentKeys.has(`${eventReminderId} ${occurrenceStartsAt}`))
    .sort(
      (one, two) => one.remindAt.localeCompare(two.remindAt) || one.eventReminderId.localeCompare(two.eventReminderId),
    )
    .slice(0, limit);
  if (waiting.length === 0) return [];
  const members = await database
    .selectFrom("folder_member")
    .innerJoin("folder_member_account", "folder_member_account.folder_member_id", "folder_member.id")
    .select(["folder_member.folder_id as folderId", "folder_member_account.account_id as accountId"])
    .where("folder_member.folder_id", "in", [...new Set(waiting.map(({ folderId }) => folderId))])
    .where((where) =>
      where.not(
        where.or([
          where.exists(
            where
              .selectFrom("folder_member_invitation")
              .select("id")
              .whereRef("folder_member_invitation.folder_member_id", "=", "folder_member.id"),
          ),
          where.exists(
            where
              .selectFrom("folder_member_former")
              .select("id")
              .whereRef("folder_member_former.folder_member_id", "=", "folder_member.id"),
          ),
        ]),
      ),
    )
    .orderBy("folder_member_account.account_id")
    .execute();
  const channels = await readMemberReminderChannels(database, {
    eventReminderIds: [...new Set(waiting.map(({ eventReminderId }) => eventReminderId))],
    accountIds: [...new Set(members.map(({ accountId }) => accountId))],
  });
  return waiting.map((reminder) => {
    const accountIds = members
      .filter(({ folderId }) => folderId === reminder.folderId)
      .map(({ accountId }) => accountId);
    const byAccount = channels.get(reminder.eventReminderId)!;
    return {
      ...reminder,
      occurrenceStartsAt: reminder.occurrenceStartsAt.replace(".000Z", "Z"),
      remindAt: reminder.remindAt.replace(".000Z", "Z"),
      accountIds,
      members: accountIds.map((accountId) => ({ accountId, channels: byAccount.get(accountId)! })),
    };
  });
}
