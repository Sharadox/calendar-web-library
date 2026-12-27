import { CALENDAR_WORDS } from "@sharadox/calendar-web-library/calendar-words";
import type { CalendarLocale } from "@sharadox/calendar-web-library/calendar-words/type";

const MINUTE = 60;
const HOUR = 3600;
const DAY = 86_400;
const WEEK = 604_800;

/** The reminders offered, in seconds before the start: at the start, minutes, hours, days, a week. */
export const REMINDER_OFFSETS: readonly number[] = [0, 300, 600, 900, 1800, HOUR, 2 * HOUR, DAY, 2 * DAY, WEEK];

/**
 * A reminder's words: "At the Start", "10 Minutes Before", "1 Hour Before", "2 Days Before", "1 Week Before" (the
 * largest unit that divides it).
 *
 * @example
 * reminderText(5400, "en"); // "90 Minutes Before"
 */
export function reminderText(seconds: number, locale: CalendarLocale): string {
  const words = CALENDAR_WORDS.editor;
  if (seconds === 0) return words.reminderAtStart[locale];
  if (seconds % WEEK === 0) return words.reminderWeeks[locale](seconds / WEEK);
  if (seconds % DAY === 0) return words.reminderDays[locale](seconds / DAY);
  if (seconds % HOUR === 0) return words.reminderHours[locale](seconds / HOUR);
  return words.reminderMinutes[locale](Math.round(seconds / MINUTE));
}

/**
 * The reminder Add Reminder adds: 10 minutes before, else the first offered one not used yet, else a week more than
 * the longest.
 *
 * @example
 * nextReminder([600]); // 0
 */
export function nextReminder(used: readonly number[]): number {
  if (!used.includes(600)) return 600;
  return REMINDER_OFFSETS.find((offset) => !used.includes(offset)) ?? Math.max(...used) + WEEK;
}
