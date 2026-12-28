import type { ReminderChannel } from "@sharadox/calendar-web-library/reminder-channel/type";

/** One reminder for one occurrence, by one channel (`contact` unless told: the only one before channels). */
export interface ReminderOccurrence {
  /** The reminder's id (`event_reminder`). */
  eventReminderId: string;
  /** The occurrence's start, an ISO instant. */
  occurrenceStartsAt: string;
  /** The channel the delivery is for: `contact` when left out. */
  channel?: ReminderChannel;
}

/** One member's delivery of a reminder for one occurrence, by one channel. */
export interface ReminderDelivery extends ReminderOccurrence {
  /** The member's account id (a UUIDv7). */
  accountId: string;
}
