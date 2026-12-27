import { eventScheduleSchema } from "@sharadox/calendar-web-library/event-schedule";
import { parseRecurrence } from "@sharadox/calendar-web-library/recurrence-parse";
import type { EventSchedule } from "@sharadox/calendar-web-library/event-schedule/type";

/**
 * Checks an event's schedule fully: its shape (`eventScheduleSchema`) and its rule's grammar (`parseRecurrence`),
 * giving it back typed. Throws zod's error for a wrong shape, `RecurrenceError` for a rule it can't expand.
 *
 * @example
 * const schedule = checkEventSchedule(body.readable);
 */
export function checkEventSchedule(value: unknown): EventSchedule {
  const schedule = eventScheduleSchema.parse(value);
  if (schedule.rule !== null) parseRecurrence(schedule.rule);
  return schedule;
}

/**
 * Whether a value is a schedule `checkEventSchedule` takes.
 *
 * @example
 * isEventSchedule({ start: "soon" }); // false
 */
export function isEventSchedule(value: unknown): boolean {
  try {
    checkEventSchedule(value);
    return true;
  } catch {
    return false;
  }
}
