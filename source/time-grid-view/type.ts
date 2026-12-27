import type { ViewOccurrence } from "@sharadox/calendar-web-library/occurrence-layout/type";
import type { CalendarLocale } from "@sharadox/calendar-web-library/calendar-words/type";

/** What a drag (or a press) on empty time asks to create: instants for a timed event, dates for an all-day one. */
export interface CreateRange {
  /** A timed event's instants (ISO 8601 with `Z`), or an all-day one's dates, the end not included. */
  start: string;
  end: string;
  allDay: boolean;
}

export interface TimeGridViewProperties {
  locale: CalendarLocale;
  /** The time zone the hours are read in (IANA). */
  timeZone: string;
  /** The days shown, in order (ISO dates). */
  days: readonly string[];
  /** Today (an ISO date), marked, with the current time's line. */
  today: string;
  /** The current time (the clock's, kept up to date every minute, when left out). */
  now?: Date;
  /** The period's occurrences, already expanded. */
  occurrences: readonly ViewOccurrence[];
  onOccurrenceSelect?: (occurrence: ViewOccurrence) => void;
  /** A drag or a press on empty time, or a press on a day's all-day row: what to create. */
  onCreate?: (range: CreateRange) => void;
  /** The minutes a drag snaps to (15 unless told); a press without a drag makes an hour. */
  minuteStep?: number;
  /** The hour the hours open scrolled to (7 unless told). */
  scrollHour?: number;
  className?: string;
}
