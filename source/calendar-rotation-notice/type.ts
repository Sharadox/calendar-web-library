import type { CalendarLocale } from "@sharadox/calendar-web-library/calendar-words/type";

export interface CalendarRotationNoticeProperties {
  locale: CalendarLocale;
  /** The calendar waiting for its new key: its name and color, shown on the card. */
  calendar: { name: string; color: string };
  /**
   * Renews the key (the calendar client's `calendarRotate`, then the calendars read again): given to a member who may
   * share, whose card says Someone Left This Folder with Renew Key; left out, the card says Waiting for a New Key.
   * Throwing is a refusal, said by `failureWords`.
   */
  onRenew?: () => Promise<void>;
  className?: string;
}
