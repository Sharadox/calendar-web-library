import { parseRecurrence } from "@sharadox/calendar-web-library/recurrence-parse";
import { expandRecurrence } from "@sharadox/calendar-web-library/recurrence-expand";
import type { EventSchedule } from "@sharadox/calendar-web-library/event-schedule/type";

/** A hundred years after a start: an UNTIL later than that counts as forever. */
const farFuture = (start: string) => `${String(Number(start.slice(0, 4)) + 100).padStart(4, "0")}${start.slice(4, 10)}`;

/**
 * When an event's last occurrence ends, in the schedule's own form, for range queries: its end when it doesn't
 * repeat, its last occurrence's (exclusions left out) when its rule has COUNT or UNTIL, null when it repeats forever (or until more than a hundred years after its start).
 * Throws `RecurrenceError` for a rule it can't expand.
 *
 * @example
 * findRecurrenceEnd({ start: "2027-01-04T10:00:00Z", end: "2027-01-04T11:00:00Z", timeZone: "UTC", allDay: false, rule: "FREQ=DAILY;COUNT=3", exclusions: [], reminders: [] });
 * // "2027-01-06T11:00:00Z"
 */
export function findRecurrenceEnd(schedule: EventSchedule): string | null {
  if (schedule.rule === null) return schedule.end;
  const rule = parseRecurrence(schedule.rule);
  if (rule.count === null && (rule.until === null || rule.until.value.slice(0, 10) > farFuture(schedule.start)))
    return null;
  return expandRecurrence(schedule, { limit: Number.POSITIVE_INFINITY }).at(-1)?.end ?? schedule.end;
}
