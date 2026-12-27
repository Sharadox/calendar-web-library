import { z } from "zod";
import type { EventSchedule } from "@sharadox/calendar-web-library/event-schedule/type";

const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY = 86_400_000;
/** The furthest a reminder may be from its event: a year (of 366 days). */
const REMINDER_MAXIMUM = 366 * 86_400;

/**
 * Whether a text is a UTC instant as schedules write it (`2027-01-04T10:00:00Z`, milliseconds allowed) and a real one.
 *
 * @example
 * isInstant("2027-01-04T10:00:00Z"); // true
 * isInstant("2027-01-04"); // false
 */
export function isInstant(text: string): boolean {
  if (!INSTANT.test(text)) return false;
  const time = Date.parse(text);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 19) === text.slice(0, 19);
}

/**
 * Whether a text is a plain date (`YYYY-MM-DD`) and a real one, as all-day schedules write their days.
 *
 * @example
 * isAllDayDate("2027-04-25"); // true
 * isAllDayDate("2027-02-30"); // false
 */
export function isAllDayDate(text: string): boolean {
  return DATE.test(text) && isInstant(`${text}T00:00:00Z`);
}

/**
 * Whether `timeZone` is an IANA time zone this runtime knows.
 *
 * @example
 * isTimeZone("Europe/Lisbon"); // true
 */
export function isTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return timeZone.length > 0;
  } catch {
    return false;
  }
}

/**
 * Checks an event's readable schedule (`EventSchedule`): times in the form its kind needs (instants or dates), an
 * end not before its start (an all-day end at least a day later), a known time zone, a rule without its `RRULE:`
 * prefix, exclusions in the start's form (at most 1 000), and at most 20 distinct whole-second reminders within a
 * year of the start. `recurrence-parse`'s schedule check adds the rule's own grammar.
 *
 * @example
 * eventScheduleSchema.parse({ start: "2027-01-04T10:00:00Z", end: "2027-01-04T11:00:00Z", timeZone: "Europe/Lisbon", allDay: false, rule: null, exclusions: [], reminders: [600] });
 */
export const eventScheduleSchema: z.ZodType<EventSchedule> = z
  .object({
    start: z.string(),
    end: z.string(),
    timeZone: z.string().refine(isTimeZone, "an unknown time zone"),
    allDay: z.boolean(),
    rule: z
      .string()
      .min(1)
      .max(1_000)
      .refine((rule) => !/^RRULE:/i.test(rule), "a rule without its RRULE: prefix")
      .nullable(),
    exclusions: z.array(z.string()).max(1_000),
    reminders: z
      .array(z.number().int().min(-REMINDER_MAXIMUM).max(REMINDER_MAXIMUM))
      .max(20)
      .refine((reminders) => new Set(reminders).size === reminders.length, "reminders without repeats"),
  })
  .superRefine((schedule, context) => {
    const form = schedule.allDay ? isAllDayDate : isInstant;
    for (const [path, value] of [
      ["start", schedule.start],
      ["end", schedule.end],
      ...schedule.exclusions.map((exclusion, index) => [`exclusions.${index}`, exclusion]),
    ] as const)
      if (!form(value))
        context.addIssue({
          code: "custom",
          path: [path],
          message: schedule.allDay ? "an all-day event's dates are YYYY-MM-DD" : "a UTC instant ending in Z",
        });
    if (!form(schedule.start) || !form(schedule.end)) return;
    const start = Date.parse(schedule.allDay ? `${schedule.start}T00:00:00Z` : schedule.start);
    const end = Date.parse(schedule.allDay ? `${schedule.end}T00:00:00Z` : schedule.end);
    if (end < start + (schedule.allDay ? DAY : 0))
      context.addIssue({ code: "custom", path: ["end"], message: "an end before its start" });
  });
