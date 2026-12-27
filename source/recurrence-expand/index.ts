import { Temporal } from "@sharadox/calendar-web-library/temporal";
import { parseRecurrence, WEEKDAYS } from "@sharadox/calendar-web-library/recurrence-parse";
import type { RecurrenceDay, RecurrenceRule } from "@sharadox/calendar-web-library/recurrence-parse/type";
import type { EventSchedule } from "@sharadox/calendar-web-library/event-schedule/type";
import type {
  RecurrenceExpandOptions,
  ScheduleOccurrence,
} from "@sharadox/calendar-web-library/recurrence-expand/type";

type PlainDate = Temporal.PlainDate;

/**
 * The most occurrences one expansion gives unless told.
 *
 * @example
 * expandRecurrence(schedule, {}).length <= OCCURRENCE_LIMIT;
 */
export const OCCURRENCE_LIMIT = 10_000;
/** The most periods (days, weeks, months, years) one expansion walks through, so an impossible rule ends. */
const PERIOD_LIMIT = 100_000;
/** Nothing is expanded past the end of year 9999. */
const LAST_DATE = Temporal.PlainDate.from("9999-12-31");

const weekdayNumber = (weekday: string) => WEEKDAYS.indexOf(weekday as never) + 1;

/** Every day of a month or a year. */
function daysOf(first: PlainDate, count: number): PlainDate[] {
  return Array.from({ length: count }, (_, index) => first.add({ days: index }));
}

/** The days of `scope` a BYDAY list names: every such weekday, or its ordinal one counted from either end. */
function expandDays(scope: PlainDate[], byDay: RecurrenceDay[]): PlainDate[] {
  return byDay.flatMap(({ weekday, ordinal }) => {
    const matching = scope.filter((day) => day.dayOfWeek === weekdayNumber(weekday));
    if (ordinal === null) return matching;
    const found = matching.at(ordinal > 0 ? ordinal - 1 : ordinal);
    return found ? [found] : [];
  });
}

/** The real days of a month that BYMONTHDAY names (negatives from its end). */
function monthDays(month: Temporal.PlainYearMonth, byMonthDay: number[]): PlainDate[] {
  return byMonthDay
    .map((day) => (day > 0 ? day : month.daysInMonth + 1 + day))
    .filter((day) => day >= 1 && day <= month.daysInMonth)
    .map((day) => month.toPlainDate({ day }));
}

const monthOf = (year: number, month: number) => Temporal.PlainYearMonth.from({ year, month });
const monthScope = (month: Temporal.PlainYearMonth) => daysOf(month.toPlainDate({ day: 1 }), month.daysInMonth);
const yearScope = (year: number) => {
  const first = Temporal.PlainDate.from({ year, month: 1, day: 1 });
  return daysOf(first, first.daysInYear);
};

/** Keeps the days BYDAY allows, its ordinals counted within each day's month (or year, when `yearly`). */
function limitByDay(dates: PlainDate[], byDay: RecurrenceDay[], yearly: boolean): PlainDate[] {
  if (byDay.length === 0) return dates;
  return dates.filter((date) => {
    const scope = yearly ? yearScope(date.year) : monthScope(monthOf(date.year, date.month));
    return expandDays(scope, byDay).some((day) => day.equals(date));
  });
}

/** The candidate days of one period of a rule (the `index`-th day, week, month or year from the start's). */
function periodDates(rule: RecurrenceRule, start: PlainDate, index: number): { first: PlainDate; dates: PlainDate[] } {
  const step = index * rule.interval;
  const months = (list: number[]) => (rule.byMonth.length === 0 ? list : rule.byMonth);
  if (rule.frequency === "daily") {
    const day = start.add({ days: step });
    const kept =
      (rule.byMonth.length === 0 || rule.byMonth.includes(day.month)) &&
      (rule.byMonthDay.length === 0 ||
        monthDays(monthOf(day.year, day.month), rule.byMonthDay).some((date) => date.equals(day)));
    return { first: day, dates: kept ? limitByDay([day], rule.byDay, false) : [] };
  }
  if (rule.frequency === "weekly") {
    const offset = (start.dayOfWeek - weekdayNumber(rule.weekStart) + 7) % 7;
    const first = start.subtract({ days: offset }).add({ weeks: step });
    const weekdays =
      rule.byDay.length === 0 ? [start.dayOfWeek] : rule.byDay.map(({ weekday }) => weekdayNumber(weekday));
    const dates = weekdays
      .map((weekday) => first.add({ days: (weekday - weekdayNumber(rule.weekStart) + 7) % 7 }))
      .filter((date) => rule.byMonth.length === 0 || rule.byMonth.includes(date.month));
    return { first, dates };
  }
  if (rule.frequency === "monthly") {
    const month = monthOf(start.year, start.month).add({ months: step });
    const first = month.toPlainDate({ day: 1 });
    if (rule.byMonth.length > 0 && !rule.byMonth.includes(month.month)) return { first, dates: [] };
    if (rule.byMonthDay.length > 0)
      return { first, dates: limitByDay(monthDays(month, rule.byMonthDay), rule.byDay, false) };
    if (rule.byDay.length > 0) return { first, dates: expandDays(monthScope(month), rule.byDay) };
    return { first, dates: monthDays(month, [start.day]) };
  }
  const year = start.year + step;
  const first = Temporal.PlainDate.from({ year, month: 1, day: 1 });
  if (rule.byMonthDay.length > 0) {
    const dates = months([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]).flatMap((month) =>
      monthDays(monthOf(year, month), rule.byMonthDay),
    );
    return { first, dates: limitByDay(dates, rule.byDay, rule.byMonth.length === 0) };
  }
  if (rule.byDay.length > 0) {
    if (rule.byMonth.length === 0) return { first, dates: expandDays(yearScope(year), rule.byDay) };
    return { first, dates: rule.byMonth.flatMap((month) => expandDays(monthScope(monthOf(year, month)), rule.byDay)) };
  }
  const dates = months([start.month]).flatMap((month) => monthDays(monthOf(year, month), [start.day]));
  return { first, dates };
}

/** Sorts a period's days, drops repeats and applies BYSETPOS. */
function selectDates(dates: PlainDate[], bySetPosition: number[]): PlainDate[] {
  const sorted = [...new Map(dates.map((date) => [date.toString(), date])).values()].sort(Temporal.PlainDate.compare);
  if (bySetPosition.length === 0) return sorted;
  const picked = bySetPosition
    .map((position) => sorted.at(position > 0 ? position - 1 : position))
    .filter((date) => date !== undefined);
  return [...new Map(picked.map((date) => [date.toString(), date])).values()].sort(Temporal.PlainDate.compare);
}

/** How many periods lie wholly before `date`, minus one for safety: where to start walking a rule without COUNT. */
function periodsBefore(rule: RecurrenceRule, start: PlainDate, date: PlainDate): number {
  if (Temporal.PlainDate.compare(date, start) <= 0) return 0;
  const units = {
    daily: () => start.until(date, { largestUnit: "days" }).days,
    weekly: () => Math.floor(start.until(date, { largestUnit: "days" }).days / 7),
    monthly: () => (date.year - start.year) * 12 + date.month - start.month,
    yearly: () => date.year - start.year,
  }[rule.frequency]();
  return Math.max(0, Math.floor(units / rule.interval) - 1);
}

/** The days a rule gives from its start, in order, the start itself first. */
function* ruleDates(rule: RecurrenceRule, start: PlainDate, skip: number, before: PlainDate): Generator<PlainDate> {
  if (skip === 0) yield start;
  for (let index = skip; index < skip + PERIOD_LIMIT; index += 1) {
    const { first, dates } = periodDates(rule, start, index);
    if (Temporal.PlainDate.compare(first, before) > 0) return;
    for (const date of selectDates(dates, rule.bySetPosition))
      if (Temporal.PlainDate.compare(date, start) > 0 && Temporal.PlainDate.compare(date, LAST_DATE) <= 0) yield date;
  }
}

/**
 * The occurrences of an event's schedule that touch [`from`, `to`), in order: its rule expanded in the event's own
 * time zone and wall time (so 09:00 stays 09:00 when the clocks change; a time the clocks skip moves forward by the
 * jump, a time they repeat is its first), the start always the first occurrence, COUNT and UNTIL applied before the
 * exclusions are left out, each occurrence as long as the first. An all-day event repeats in dates. Throws
 * `RecurrenceError` for a rule it can't expand.
 *
 * @example
 * expandRecurrence({ start: "2027-03-27T09:00:00Z", end: "2027-03-27T10:00:00Z", timeZone: "Europe/Lisbon", allDay: false, rule: "FREQ=DAILY;COUNT=2", exclusions: [], reminders: [] }, {});
 * // [{ start: "2027-03-27T09:00:00Z", end: "2027-03-27T10:00:00Z" }, { start: "2027-03-28T08:00:00Z", end: "2027-03-28T09:00:00Z" }]
 */
export function expandRecurrence(
  schedule: EventSchedule,
  { from, to, limit = OCCURRENCE_LIMIT }: RecurrenceExpandOptions,
): ScheduleOccurrence[] {
  const rule = schedule.rule === null ? null : parseRecurrence(schedule.rule);
  const { timeZone, allDay } = schedule;
  const startDate = allDay
    ? Temporal.PlainDate.from(schedule.start)
    : Temporal.Instant.from(schedule.start).toZonedDateTimeISO(timeZone).toPlainDate();
  const wallTime = allDay ? null : Temporal.Instant.from(schedule.start).toZonedDateTimeISO(timeZone).toPlainTime();
  const length = allDay
    ? Temporal.PlainDate.from(schedule.start).until(schedule.end, { largestUnit: "days" }).days
    : Date.parse(schedule.end) - Date.parse(schedule.start);
  // Each occurrence as a comparable number (milliseconds, or days for all-day events) and its text.
  const dayNumber = (date: PlainDate) => date.since("1970-01-01", { largestUnit: "days" }).days;
  const position = (text: string) => (allDay ? dayNumber(Temporal.PlainDate.from(text)) : Date.parse(text));
  const occurrenceOf = (date: PlainDate) => {
    if (allDay) return { at: dayNumber(date), start: date.toString(), end: date.add({ days: length }).toString() };
    const instant = date.toPlainDateTime(wallTime!).toZonedDateTime(timeZone).toInstant();
    return {
      at: instant.epochMilliseconds,
      start: instant.toString(),
      end: Temporal.Instant.fromEpochMilliseconds(instant.epochMilliseconds + length).toString(),
    };
  };
  const fromAt = from === undefined ? -Infinity : position(from);
  const toAt = to === undefined ? Infinity : position(to);
  const excluded = new Set(schedule.exclusions.map(position));
  const until = rule?.until ?? null;
  const untilAt =
    until === null
      ? Infinity
      : allDay || until.kind === "date"
        ? dayNumber(Temporal.PlainDate.from(until.value.slice(0, 10)))
        : until.kind === "instant"
          ? Date.parse(until.value)
          : Temporal.PlainDateTime.from(until.value).toZonedDateTime(timeZone).epochMilliseconds;
  const pastUntil = (occurrence: { at: number }, date: PlainDate) =>
    !allDay && until?.kind === "date" ? dayNumber(date) > untilAt : occurrence.at > untilAt;
  const dateOf = (text: string | undefined, fallback: PlainDate) =>
    text === undefined
      ? fallback
      : allDay
        ? Temporal.PlainDate.from(text)
        : Temporal.Instant.from(text).toZonedDateTimeISO(timeZone).toPlainDate();
  const lastDate = dateOf(to, LAST_DATE).add({ days: 1 });
  const lengthDays = allDay ? length : Math.ceil(length / 86_400_000);
  const firstDate = dateOf(from, startDate).subtract({ days: lengthDays + 1 });
  const skip = rule === null || rule.count !== null ? 0 : periodsBefore(rule, startDate, firstDate);
  const dates = rule === null ? [startDate] : ruleDates(rule, startDate, skip, lastDate);

  const found: ScheduleOccurrence[] = [];
  let counted = 0;
  for (const date of dates) {
    const occurrence = occurrenceOf(date);
    counted += 1;
    if (rule !== null && ((rule.count !== null && counted > rule.count) || pastUntil(occurrence, date))) break;
    const end = occurrence.at + length;
    if (occurrence.at >= toAt || found.length >= limit) break;
    const touches = end > fromAt || (length === 0 && occurrence.at >= fromAt);
    if (touches && !excluded.has(occurrence.at)) found.push({ start: occurrence.start, end: occurrence.end });
  }
  return found;
}
