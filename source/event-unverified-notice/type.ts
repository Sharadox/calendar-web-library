import type { CalendarLocale } from "@sharadox/calendar-web-library/calendar-words/type";

export interface EventUnverifiedNoticeProperties {
  locale: CalendarLocale;
  /** The calendar holding them: its name and color, shown on the card. */
  calendar: { name: string; color: string };
  /** How many of its events failed their check (the calendar client's `eventUnverifiedRead`, for this calendar). */
  count: number;
  className?: string;
}
