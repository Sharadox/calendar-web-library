/** The Repeat field's choices: the presets, Custom, or a rule kept as it was imported (one the field can't show). */
export type RepeatPreset = "none" | "daily" | "weekly" | "monthly" | "yearly" | "weekdays" | "custom" | "kept";

/** How often a custom rule repeats (RFC 5545 `FREQ`). */
export type RepeatFrequency = "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";

/** A day of the week, as RFC 5545 writes it. */
export type RepeatWeekday = "MO" | "TU" | "WE" | "TH" | "FR" | "SA" | "SU";

/** What the Repeat field holds. */
export interface RepeatChoice {
  preset: RepeatPreset;
  /** Custom: every how many days, weeks, months or years (1 or more). */
  interval: number;
  frequency: RepeatFrequency;
  /** Custom and weekly: the days of the week it happens on. */
  days: RepeatWeekday[];
  /** Kept: the rule as it was (an RRULE value, without "RRULE:"). */
  kept: string;
}
