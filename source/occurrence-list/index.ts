import { Temporal } from "@sharadox/calendar-web-library/temporal";
import { expandRecurrence, OCCURRENCE_LIMIT } from "@sharadox/calendar-web-library/recurrence-expand";
import type { Occurrence } from "@sharadox/calendar-web-library/occurrence/type";
import type { CalendarEvent, OccurrenceListOptions } from "@sharadox/calendar-web-library/occurrence-list/type";

/** Where a day begins in a time zone, in milliseconds. */
const dayStart = (date: string, timeZone: string) =>
  Temporal.PlainDate.from(date).toZonedDateTime({ timeZone }).epochMilliseconds;

/**
 * Every occurrence of the events in [`from`, `to`), sorted by start (an all-day event starts at the beginning of its
 * day in the viewer's `timeZone`; ties by event id), at most `limit` of them, the earliest kept. A timed event's
 * recurrence is expanded in its own time zone; an all-day event lasts from the start of its first day to the start
 * of the day after its last, in the viewer's zone. Throws `RecurrenceError` for a rule it can't expand.
 *
 * @example
 * listOccurrences(events, { from: "2027-01-04T00:00:00Z", to: "2027-01-11T00:00:00Z", timeZone: "Europe/Lisbon" });
 */
export function listOccurrences(
  events: CalendarEvent[],
  { from, to, timeZone, limit = OCCURRENCE_LIMIT }: OccurrenceListOptions,
): Occurrence[] {
  const fromAt = Date.parse(from);
  const toAt = Date.parse(to);
  const dateOf = (instant: string) => Temporal.Instant.from(instant).toZonedDateTimeISO(timeZone).toPlainDate();
  const fromDate = dateOf(from).toString();
  const toDate = dateOf(to).add({ days: 1 }).toString();
  const found: { at: number; occurrence: Occurrence }[] = [];
  for (const { eventId, folderId, title, color, schedule } of events) {
    const { allDay } = schedule;
    const range = allDay ? { from: fromDate, to: toDate } : { from, to };
    for (const { start, end } of expandRecurrence(schedule, { ...range, limit })) {
      const at = allDay ? dayStart(start, timeZone) : Date.parse(start);
      const until = allDay ? dayStart(end, timeZone) : Date.parse(end);
      if (allDay && (at >= toAt || until <= fromAt)) continue;
      found.push({
        at,
        occurrence: { eventId, folderId, start, end, allDay, recurring: schedule.rule !== null, title, color },
      });
    }
  }
  return found
    .sort((one, two) => one.at - two.at || one.occurrence.eventId.localeCompare(two.occurrence.eventId, "en"))
    .slice(0, limit)
    .map(({ occurrence }) => occurrence);
}
