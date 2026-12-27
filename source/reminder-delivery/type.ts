/** One reminder for one occurrence. */
export interface ReminderOccurrence {
  /** The reminder's id (`event_reminder`). */
  eventReminderId: string;
  /** The occurrence's start, an ISO instant. */
  occurrenceStartsAt: string;
}

/** One member's delivery of a reminder for one occurrence. */
export interface ReminderDelivery extends ReminderOccurrence {
  /** The member's account id (a UUIDv7). */
  accountId: string;
}
