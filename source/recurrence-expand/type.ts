/**
 * Which occurrences to expand: those touching [`from`, `to`), both in the schedule's own form (UTC instants for a
 * timed event, dates for an all-day one); either left out means unbounded. At most `limit` (10 000 unless told).
 */
export type RecurrenceExpandOptions = { from?: string; to?: string; limit?: number };

/** One occurrence of a schedule: its start and end, in the schedule's own form. */
export type ScheduleOccurrence = { start: string; end: string };
