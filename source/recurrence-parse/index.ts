import { RecurrenceError } from "@sharadox/calendar-web-library/recurrence-error";
import { Temporal } from "@sharadox/calendar-web-library/temporal";
import type {
  RecurrenceDay,
  RecurrenceRule,
  RecurrenceUntil,
  Weekday,
} from "@sharadox/calendar-web-library/recurrence-parse/type";

/**
 * The weekdays in RFC 5545's order, Monday first.
 *
 * @example
 * WEEKDAYS.indexOf("WE"); // 2
 */
export const WEEKDAYS: readonly Weekday[] = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];

/**
 * The most occurrences a rule's COUNT may ask for.
 *
 * @example
 * COUNT_MAXIMUM; // 10000
 */
export const COUNT_MAXIMUM = 10_000;

const FREQUENCIES = ["DAILY", "WEEKLY", "MONTHLY", "YEARLY"];
const UNSUPPORTED_FREQUENCIES = ["SECONDLY", "MINUTELY", "HOURLY"];
const UNSUPPORTED_PARTS = ["BYSECOND", "BYMINUTE", "BYHOUR", "BYYEARDAY", "BYWEEKNO", "RSCALE", "SKIP"];
const PARTS = ["FREQ", "INTERVAL", "COUNT", "UNTIL", "BYDAY", "BYMONTHDAY", "BYMONTH", "BYSETPOS", "WKST"];

const integer = (part: string, text: string, minimum: number, maximum: number, zero = true): number => {
  const value = /^[+-]?\d+$/.test(text) ? Number(text) : Number.NaN;
  if (!(value >= minimum && value <= maximum) || (!zero && value === 0))
    throw new RecurrenceError(`${part}=${text} isn't between ${minimum} and ${maximum}${zero ? "" : ", 0 excluded"}`);
  return value;
};

const list = (part: string, text: string, minimum: number, maximum: number, zero = true): number[] =>
  text.split(",").map((value) => integer(part, value, minimum, maximum, zero));

const readUntil = (text: string): RecurrenceUntil => {
  const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z?))?$/.exec(text);
  if (match) {
    const [, year, month, day, hour, minute, second, zone] = match;
    const date = `${year}-${month}-${day}`;
    const time = `${date}T${hour ?? "00"}:${minute ?? "00"}:${second ?? "00"}`;
    try {
      Temporal.PlainDateTime.from(time, { overflow: "reject" });
      if (Number(second) > 59) throw new RangeError(time);
    } catch {
      throw new RecurrenceError(`UNTIL=${text} isn't a real date or time`);
    }
    if (hour === undefined) return { kind: "date", value: date };
    return zone ? { kind: "instant", value: `${time}Z` } : { kind: "floating", value: time };
  }
  throw new RecurrenceError(`UNTIL=${text} isn't a date (YYYYMMDD) or a date and time (YYYYMMDDTHHMMSS[Z])`);
};

const readDay = (text: string, yearly: boolean): RecurrenceDay => {
  const match = /^([+-]?\d{1,2})?(MO|TU|WE|TH|FR|SA|SU)$/.exec(text);
  if (!match) throw new RecurrenceError(`BYDAY=${text} isn't a weekday (MO…SU), with an ordinal or none`);
  const limit = yearly ? 53 : 5;
  return {
    weekday: match[2] as Weekday,
    ordinal: match[1] === undefined ? null : integer("BYDAY", match[1], -limit, limit, false),
  };
};

/**
 * Reads an RFC 5545 RRULE value (without `RRULE:`), refusing with a `RecurrenceError` anything this library doesn't
 * expand: FREQ DAILY, WEEKLY, MONTHLY and YEARLY, with INTERVAL, COUNT (at most 10 000) or UNTIL, BYDAY (ordinals in
 * MONTHLY and YEARLY rules), BYMONTHDAY (negatives count from the month's end; not in WEEKLY rules), BYMONTH,
 * BYSETPOS (with another BY part) and WKST. HOURLY and finer, BYWEEKNO, BYYEARDAY, BYHOUR and the like are refused.
 *
 * @example
 * parseRecurrence("FREQ=MONTHLY;BYDAY=-1FR").byDay; // [{ weekday: "FR", ordinal: -1 }]
 */
export function parseRecurrence(text: string): RecurrenceRule {
  if (/^RRULE:/i.test(text)) throw new RecurrenceError("a rule is given without its RRULE: prefix");
  const parts = new Map<string, string>();
  for (const piece of text.split(";").filter(Boolean)) {
    const [rawName, ...rest] = piece.split("=");
    const name = rawName!.toUpperCase();
    if (UNSUPPORTED_PARTS.includes(name)) throw new RecurrenceError(`${name} isn't supported`);
    if (!PARTS.includes(name)) throw new RecurrenceError(`${name} isn't a part of a rule`);
    if (parts.has(name)) throw new RecurrenceError(`${name} is given twice`);
    if (rest.length === 0) throw new RecurrenceError(`${name} has no value`);
    parts.set(name, rest.join("=").toUpperCase());
  }
  const frequency = parts.get("FREQ");
  if (frequency === undefined) throw new RecurrenceError("a rule needs a FREQ");
  if (UNSUPPORTED_FREQUENCIES.includes(frequency))
    throw new RecurrenceError(`FREQ=${frequency} isn't supported: only DAILY, WEEKLY, MONTHLY and YEARLY`);
  if (!FREQUENCIES.includes(frequency)) throw new RecurrenceError(`FREQ=${frequency} isn't a frequency`);
  if (parts.has("COUNT") && parts.has("UNTIL")) throw new RecurrenceError("a rule can't have both COUNT and UNTIL");
  const yearly = frequency === "YEARLY";
  const byDay =
    parts
      .get("BYDAY")
      ?.split(",")
      .map((day) => readDay(day, yearly)) ?? [];
  if ((frequency === "DAILY" || frequency === "WEEKLY") && byDay.some(({ ordinal }) => ordinal !== null))
    throw new RecurrenceError("a BYDAY ordinal (2MO, -1FR) belongs only in MONTHLY or YEARLY rules");
  const byMonthDay = parts.has("BYMONTHDAY") ? list("BYMONTHDAY", parts.get("BYMONTHDAY")!, -31, 31, false) : [];
  if (frequency === "WEEKLY" && byMonthDay.length > 0)
    throw new RecurrenceError("BYMONTHDAY can't be used in a WEEKLY rule");
  const byMonth = parts.has("BYMONTH") ? list("BYMONTH", parts.get("BYMONTH")!, 1, 12) : [];
  const bySetPosition = parts.has("BYSETPOS") ? list("BYSETPOS", parts.get("BYSETPOS")!, -366, 366, false) : [];
  if (bySetPosition.length > 0 && byDay.length + byMonthDay.length + byMonth.length === 0)
    throw new RecurrenceError("BYSETPOS needs another BY part (BYDAY, BYMONTHDAY or BYMONTH)");
  const weekStart = parts.get("WKST") ?? "MO";
  if (!WEEKDAYS.includes(weekStart as Weekday)) throw new RecurrenceError(`WKST=${weekStart} isn't a weekday`);
  return {
    frequency: frequency.toLowerCase() as RecurrenceRule["frequency"],
    interval: parts.has("INTERVAL") ? integer("INTERVAL", parts.get("INTERVAL")!, 1, 10_000) : 1,
    count: parts.has("COUNT") ? integer("COUNT", parts.get("COUNT")!, 1, COUNT_MAXIMUM) : null,
    until: parts.has("UNTIL") ? readUntil(parts.get("UNTIL")!) : null,
    byDay,
    byMonthDay,
    byMonth,
    bySetPosition,
    weekStart: weekStart as Weekday,
  };
}
