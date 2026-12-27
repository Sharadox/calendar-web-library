import type { CalendarLocale } from "@sharadox/calendar-web-library/calendar-words/type";

export interface CalendarDeleteDialogProperties {
  open: boolean;
  locale: CalendarLocale;
  /** The calendar's name. */
  name: string;
  /** Deletes it: true once deleted (the dialog closes), false to stay. */
  onDelete: () => Promise<boolean>;
  onClose: () => void;
}
