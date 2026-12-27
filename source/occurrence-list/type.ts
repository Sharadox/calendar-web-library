import type { EventSchedule } from "@sharadox/calendar-web-library/event-schedule/type";

/** An event as `listOccurrences` takes it: its ids, its decrypted title, its calendar's color and its schedule. */
export type CalendarEvent = {
  eventId: string;
  folderId: string;
  title: string;
  color: string;
  schedule: EventSchedule;
};

/**
 * The range to list, [`from`, `to`) in UTC instants, the viewer's `timeZone` (which places all-day events on the
 * viewer's own days), and the most occurrences to answer (10 000 unless told).
 */
export type OccurrenceListOptions = { from: string; to: string; timeZone: string; limit?: number };
