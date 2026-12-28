/**
 * How a reminder reaches people: `contact`, Contact Communication (an email to their Contacts); `application`,
 * Application Communication (the account system's Communications, shown in the bell); `device`, Device Notification
 * (Web Push to the devices they allowed).
 */
export type ReminderChannel = "contact" | "application" | "device";

/** One of an event's reminders (seconds before each occurrence's start) and the channels it goes by. */
export type ReminderChannelSet = { offsetSeconds: number; channels: ReminderChannel[] };

/** Which reminder to set (the event's item and its offset), and the channels it goes by from now on. */
export type ReminderChannelSetOptions = ReminderChannelSet & { itemId: string };
