import type { EventContent } from "@sharadox/calendar-web-library/event-content/type";
import type { EventSchedule } from "@sharadox/calendar-web-library/event-schedule/type";

/** An event read from (or written to) an ICS file: its encrypted content and its readable schedule. */
export type IcsEvent = { content: EventContent; schedule: EventSchedule };

/** Something `parseIcs` left out: why, and the line its VEVENT began on. */
export type IcsSkip = { reason: string; line: number };

/** What `parseIcs` read. */
export type IcsParseResult = { events: IcsEvent[]; skipped: IcsSkip[] };

/** The zone for floating times and UTC events, unless the file names one (`X-WR-TIMEZONE`). */
export type IcsParseOptions = { timeZone: string };
