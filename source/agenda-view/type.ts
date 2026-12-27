import type { ViewOccurrence } from "@sharadox/calendar-web-library/occurrence-layout/type";
import type { CalendarLocale } from "@sharadox/calendar-web-library/calendar-words/type";

export interface AgendaViewProperties {
  locale: CalendarLocale;
  /** The time zone timed occurrences are placed in (IANA). */
  timeZone: string;
  /** The first day listed (an ISO date). */
  date: string;
  /** Today (an ISO date), marked. */
  today: string;
  /** How many days are listed (the agenda's 30 unless told). */
  days?: number;
  /** The period's occurrences, already expanded. */
  occurrences: readonly ViewOccurrence[];
  onOccurrenceSelect?: (occurrence: ViewOccurrence) => void;
  className?: string;
}
