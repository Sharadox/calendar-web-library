import { addDays, addMonths, monthWeeks, startOfWeek } from "@sharadox/interface-web-library/calendar-date";
import type { CalendarView } from "@sharadox/calendar-web-library/calendar-period/type";

/** How many days the agenda lists, and how far Previous and Next move it. */
export const AGENDA_DAYS = 30;

const dateOf = (iso: string) => new Date(`${iso}T00:00:00Z`);
const capital = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1);

/**
 * The days a view covers around a date: the day; its week from `weekStart` (0 Sunday, 1 Monday…); every day of the
 * month's weeks, whole; or the agenda's coming days from it.
 *
 * @example
 * periodDays("week", "2027-07-07", 1); // ["2027-07-05", …, "2027-07-11"]
 */
export function periodDays(view: CalendarView, date: string, weekStart: number): string[] {
  if (view === "day") return [date];
  if (view === "month") return monthWeeks(date, weekStart).flat();
  const first = view === "week" ? startOfWeek(date, weekStart) : date;
  return Array.from({ length: view === "week" ? 7 : AGENDA_DAYS }, (_, index) => addDays(first, index));
}

/**
 * The date Previous (`-1`) or Next (`1`) moves to: a day, a week, a month (the same day, or the month's last) or the
 * agenda's length.
 *
 * @example
 * periodMove("month", "2027-01-31", 1); // "2027-02-28"
 */
export function periodMove(view: CalendarView, date: string, direction: number): string {
  if (view === "month") return addMonths(date, direction);
  return addDays(date, direction * { day: 1, week: 7, agenda: AGENDA_DAYS }[view]);
}

/**
 * The period's name, as the toolbar's heading shows it, in the reader's language (`Intl`): "July 2027",
 * "Wednesday, July 7, 2027", "July 5 – 11, 2027".
 *
 * @example
 * periodTitle("month", "2027-07-07", "pt-PT", 1); // "Julho de 2027"
 */
export function periodTitle(view: CalendarView, date: string, locale: string, weekStart: number): string {
  if (view === "month")
    return capital(
      new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(dateOf(date)),
    );
  if (view === "day")
    return capital(
      new Intl.DateTimeFormat(locale, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(dateOf(date)),
    );
  const days = periodDays(view, date, weekStart);
  return capital(
    new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).formatRange(
      dateOf(days[0]!),
      dateOf(days.at(-1)!),
    ),
  );
}
