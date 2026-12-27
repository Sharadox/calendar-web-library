import type { ViewOccurrence } from "@sharadox/calendar-web-library/occurrence-layout/type";
import type { CalendarLocale } from "@sharadox/calendar-web-library/calendar-words/type";

export interface MonthViewProperties {
  locale: CalendarLocale;
  /** The time zone timed occurrences are placed in (IANA). */
  timeZone: string;
  /** A day of the month shown (an ISO date). */
  date: string;
  /** Today (an ISO date), marked. */
  today: string;
  /** The first day of the week: 0 Sunday, 1 Monday (the default)… */
  weekStart?: number;
  /** The month's occurrences, already expanded (more may be given: only the grid's days show). */
  occurrences: readonly ViewOccurrence[];
  /** How many occurrences a day lists before "+N More" (3 unless told). */
  maximumShown?: number;
  /** A day pressed (its space, Enter or Space on it, or its "+N More"). */
  onDaySelect?: (date: string) => void;
  /** An occurrence pressed. */
  onOccurrenceSelect?: (occurrence: ViewOccurrence) => void;
  /** The keyboard went to a day of another month: the application shows that month. */
  onDateChange?: (date: string) => void;
  className?: string;
}
