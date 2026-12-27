/** A weekday as RFC 5545 writes it. */
export type Weekday = "MO" | "TU" | "WE" | "TH" | "FR" | "SA" | "SU";

/** One BYDAY value: a weekday, with its ordinal (`2MO`: the second Monday; `-1FR`: the last Friday) or none. */
export type RecurrenceDay = { weekday: Weekday; ordinal: number | null };

/**
 * A rule's UNTIL: a UTC instant (`…Z`), a floating date and time (read in the event's time zone), or a date.
 * `value` is ISO 8601: `1997-12-24T00:00:00Z`, `1997-12-24T09:30:00`, `1997-12-24`.
 */
export type RecurrenceUntil = { kind: "instant" | "floating" | "date"; value: string };

/** An RFC 5545 recurrence rule, read. Empty lists mean the part isn't given. */
export type RecurrenceRule = {
  frequency: "daily" | "weekly" | "monthly" | "yearly";
  interval: number;
  count: number | null;
  until: RecurrenceUntil | null;
  byDay: RecurrenceDay[];
  byMonthDay: number[];
  byMonth: number[];
  bySetPosition: number[];
  weekStart: Weekday;
};
