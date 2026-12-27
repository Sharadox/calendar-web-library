import type { RecurrenceRule, RecurrenceUntil } from "@sharadox/calendar-web-library/recurrence-parse/type";

const untilText = ({ value }: RecurrenceUntil): string => value.replaceAll(/[-:]/g, "");

/**
 * Writes a recurrence rule as an RRULE value (without `RRULE:`), its parts in one canonical order (FREQ, INTERVAL,
 * COUNT or UNTIL, BYMONTH, BYMONTHDAY, BYDAY, BYSETPOS, WKST), defaults (INTERVAL=1, WKST=MO) left out.
 *
 * @example
 * formatRecurrence(parseRecurrence("byday=mo;freq=weekly")); // "FREQ=WEEKLY;BYDAY=MO"
 */
export function formatRecurrence(rule: RecurrenceRule): string {
  const parts = [`FREQ=${rule.frequency.toUpperCase()}`];
  if (rule.interval !== 1) parts.push(`INTERVAL=${rule.interval}`);
  if (rule.count !== null) parts.push(`COUNT=${rule.count}`);
  if (rule.until !== null) parts.push(`UNTIL=${untilText(rule.until)}`);
  if (rule.byMonth.length > 0) parts.push(`BYMONTH=${rule.byMonth.join(",")}`);
  if (rule.byMonthDay.length > 0) parts.push(`BYMONTHDAY=${rule.byMonthDay.join(",")}`);
  if (rule.byDay.length > 0)
    parts.push(`BYDAY=${rule.byDay.map(({ weekday, ordinal }) => `${ordinal ?? ""}${weekday}`).join(",")}`);
  if (rule.bySetPosition.length > 0) parts.push(`BYSETPOS=${rule.bySetPosition.join(",")}`);
  if (rule.weekStart !== "MO") parts.push(`WKST=${rule.weekStart}`);
  return parts.join(";");
}
