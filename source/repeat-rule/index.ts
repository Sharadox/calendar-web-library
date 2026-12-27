import type { RepeatChoice, RepeatFrequency, RepeatWeekday } from "@sharadox/calendar-web-library/repeat-rule/type";

/** The days of the week as RFC 5545 writes them, Monday first. */
export const REPEAT_WEEKDAYS: readonly RepeatWeekday[] = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];
const WORKING_DAYS = "MO,TU,WE,TH,FR";
const FREQUENCIES: readonly RepeatFrequency[] = ["DAILY", "WEEKLY", "MONTHLY", "YEARLY"];

/**
 * A date's day of the week, as RFC 5545 writes it.
 *
 * @example
 * weekdayCode("2027-07-07"); // "WE"
 */
export function weekdayCode(date: string): RepeatWeekday {
  return REPEAT_WEEKDAYS[(new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7]!;
}

const inWeekOrder = (days: readonly RepeatWeekday[]) => REPEAT_WEEKDAYS.filter((day) => days.includes(day));

/**
 * The RRULE value (without "RRULE:") the Repeat field's choice makes for an event starting on `startDate`, or null
 * when it doesn't repeat. Weekly repeats on the start's day; Custom writes its interval and, weekly, its days (the
 * start's day when none is chosen).
 *
 * @example
 * repeatRule({ preset: "weekly", … }, "2027-07-07"); // "FREQ=WEEKLY;BYDAY=WE"
 */
export function repeatRule(choice: RepeatChoice, startDate: string): string | null {
  switch (choice.preset) {
    case "none":
      return null;
    case "daily":
      return "FREQ=DAILY";
    case "weekly":
      return `FREQ=WEEKLY;BYDAY=${weekdayCode(startDate)}`;
    case "monthly":
      return "FREQ=MONTHLY";
    case "yearly":
      return "FREQ=YEARLY";
    case "weekdays":
      return `FREQ=WEEKLY;BYDAY=${WORKING_DAYS}`;
    case "kept":
      return choice.kept;
    case "custom": {
      const parts = [`FREQ=${choice.frequency}`];
      if (choice.interval > 1) parts.push(`INTERVAL=${choice.interval}`);
      if (choice.frequency === "WEEKLY") {
        const days = inWeekOrder(choice.days);
        parts.push(`BYDAY=${(days.length > 0 ? days : [weekdayCode(startDate)]).join(",")}`);
      }
      return parts.join(";");
    }
  }
}

/**
 * What the Repeat field shows for a stored rule: its preset, Custom with its interval and days, or the rule kept as
 * it was when the field can't show it (a COUNT, an UNTIL, "the first Monday"…), so saving never changes it unasked.
 *
 * @example
 * repeatChoice("FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR", "2027-07-07").preset; // "weekdays"
 */
export function repeatChoice(rule: string | null, startDate: string): RepeatChoice {
  const own = weekdayCode(startDate);
  const plain: RepeatChoice = { preset: "none", interval: 1, frequency: "WEEKLY", days: [own], kept: "" };
  if (rule === null) return plain;
  const kept: RepeatChoice = { ...plain, preset: "kept", kept: rule };
  const parts = new Map(rule.split(";").map((part) => part.split("=") as [string, string]));
  const frequency = parts.get("FREQ") as RepeatFrequency | undefined;
  const interval = Number(parts.get("INTERVAL") ?? "1");
  const byDay = parts.get("BYDAY");
  const days = byDay === undefined ? [] : (byDay.split(",") as RepeatWeekday[]);
  const known = [...parts.keys()].every((key) => ["FREQ", "INTERVAL", "BYDAY"].includes(key));
  if (
    !known ||
    !frequency ||
    !FREQUENCIES.includes(frequency) ||
    !Number.isInteger(interval) ||
    interval < 1 ||
    (byDay !== undefined && (frequency !== "WEEKLY" || !days.every((day) => REPEAT_WEEKDAYS.includes(day))))
  )
    return kept;
  if (interval === 1) {
    if (frequency === "DAILY") return { ...plain, preset: "daily" };
    if (frequency === "MONTHLY") return { ...plain, preset: "monthly" };
    if (frequency === "YEARLY") return { ...plain, preset: "yearly" };
    const written = inWeekOrder(days).join(",");
    if (written === WORKING_DAYS) return { ...plain, preset: "weekdays" };
    if (byDay === undefined || written === own) return { ...plain, preset: "weekly" };
  }
  return { ...plain, preset: "custom", interval, frequency, days: days.length > 0 ? inWeekOrder(days) : [own] };
}
