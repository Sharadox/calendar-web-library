import type { EventContent } from "@sharadox/calendar-web-library/event-content/type";
import type { EventSchedule } from "@sharadox/calendar-web-library/event-schedule/type";

/** An event read from (or written to) an ICS file: its encrypted content and its readable schedule. */
export type IcsEvent = { content: EventContent; schedule: EventSchedule };

/**
 * Why `parseIcs` (or calendar-client's `icsImport`) left an event out, as a fixed identifier an interface translates
 * (`ICS_SKIP_REASONS` lists them): `unterminated` its END:VEVENT is missing; `cancelled` its STATUS is CANCELLED;
 * `missing-start` it has no DTSTART; `unknown-time-zone` its TZID names no zone known; `unsupported-rule` its RRULE
 * can't be read or expanded (an HOURLY rule, a part not supported); `duplicate` an event with the same UID (and the
 * same RECURRENCE-ID) came before it; `invalid` anything else it can't read (a date, a duration, an end before its
 * start).
 */
export type IcsSkipReason =
  "unterminated" | "cancelled" | "missing-start" | "unknown-time-zone" | "unsupported-rule" | "duplicate" | "invalid";

/** Something `parseIcs` left out: why (an identifier), and the line its VEVENT began on. */
export type IcsSkip = { reason: IcsSkipReason; line: number };

/** What `parseIcs` read. */
export type IcsParseResult = { events: IcsEvent[]; skipped: IcsSkip[] };

/** The zone for floating times and UTC events, unless the file names one (`X-WR-TIMEZONE`). */
export type IcsParseOptions = { timeZone: string };
