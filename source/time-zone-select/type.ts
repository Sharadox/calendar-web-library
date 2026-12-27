import type { CalendarLocale } from "@sharadox/calendar-web-library/calendar-words/type";

export interface TimeZoneSelectProperties {
  locale: CalendarLocale;
  /** The field's label ("Time Zone"). */
  label: string;
  /** The chosen time zone (IANA). */
  value: string;
  onChange: (timeZone: string) => void;
  /** The time zones offered (every one the browser knows unless told). */
  timeZones?: readonly string[];
  /** The moment the offsets are shown for (now unless told), as they change with summer time. */
  at?: Date;
  disabled?: boolean;
  className?: string;
}
