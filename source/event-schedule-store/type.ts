import type { EventSchedule } from "@sharadox/calendar-web-library/event-schedule/type";

/** An event's schedule as the server holds it, with its item and folder. */
export type StoredEventSchedule = { itemId: string; folderId: string; schedule: EventSchedule };

/** Which events to read: those of `folderIds` that may have an occurrence touching [`from`, `to`) (UTC instants). */
export type EventRangeOptions = { folderIds: string[]; from: string; to: string };
