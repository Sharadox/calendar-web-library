import type { CalendarLocale } from "@sharadox/calendar-web-library/calendar-words/type";

/** An event the import left out: why (ics-parse's reason), and the file's line its VEVENT began on. */
export interface ImportSkip {
  reason: string;
  line: number;
}

/** What an import did. */
export interface ImportSummary {
  imported: number;
  skipped: readonly ImportSkip[];
}

export interface CalendarImportDialogProperties {
  open: boolean;
  locale: CalendarLocale;
  /** The calendars events can go into (those this account may write to). */
  calendars: readonly { id: string; name: string }[];
  /** The calendar chosen first (the first one unless told). */
  defaultCalendarId?: string;
  /** Reads the file and imports it into the calendar: its summary, or null when it failed. */
  onImport: (file: File, calendarId: string) => Promise<ImportSummary | null>;
  onClose: () => void;
}
