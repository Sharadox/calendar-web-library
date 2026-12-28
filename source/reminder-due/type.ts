import type { ReminderChannel } from "@sharadox/calendar-web-library/reminder-channel/type";

/**
 * A reminder to send now: which event (item) and calendar (folder), the occurrence it is for (its start, a UTC
 * instant; an all-day event's day starts at midnight in its zone), when it was due, its offset, the event's zone and
 * whether it is all day (to word "at 14:00"), the accounts to tell (the folder's accepted members), and each of them
 * with the channels to tell them by (`members`, in the same order: their own choice, else their default, else
 * Contact Communication; at least one, in `REMINDER_CHANNELS`' order). No title: the server can't read it.
 */
export type DueReminder = {
  eventReminderId: string;
  itemId: string;
  folderId: string;
  occurrenceStartsAt: string;
  remindAt: string;
  offsetSeconds: number;
  timeZone: string;
  allDay: boolean;
  accountIds: string[];
  members: { accountId: string; channels: ReminderChannel[] }[];
};

/** The window to look in: reminders due in [`from`, `to`) (UTC instants), at most `limit` (1 000 unless told). */
export type DueReminderOptions = { from: string; to: string; limit?: number };
