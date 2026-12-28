/**
 * How a reminder reaches a member: `contact`, Contact Communication (an email to their Contacts); `application`,
 * Application Communication (the account system's Communications, shown in the bell); `device`, Device Notification
 * (Web Push to the devices they allowed).
 */
export type ReminderChannel = "contact" | "application" | "device";

/**
 * One of an event's reminders (seconds before each occurrence's start) and the channels it reaches one member by:
 * their own choice (`own`), or else their default (`setReminderDefault`; Contact Communication until they choose).
 */
export type ReminderChannelSet = { offsetSeconds: number; channels: ReminderChannel[]; own: boolean };

/** Which reminder (the event's item and its offset) and whose choice (the member's account). */
export type ReminderMemberOptions = { itemId: string; offsetSeconds: number; accountId: string };

/** Which reminder and member, and the channels it reaches them by from now on (at least one). */
export type ReminderChannelSetOptions = ReminderMemberOptions & { channels: readonly ReminderChannel[] };

/** Which members' channels to read, for which events. */
export type ReminderChannelReadOptions = { itemIds: string[]; accountId: string };

/** Many reminders and members at once (`event_reminder` ids, account ids), for the queue. */
export type MemberReminderChannelOptions = { eventReminderIds: string[]; accountIds: string[] };
