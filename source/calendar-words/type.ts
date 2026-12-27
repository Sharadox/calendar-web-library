/** The languages the calendar's screens speak. */
export type CalendarLocale = "en" | "pt";

/** One text in every language of the screens. */
export type CalendarText = Record<CalendarLocale, string>;

/** A text that takes a value ("3 More"), in every language. */
export type CalendarCountText = Record<CalendarLocale, (count: number) => string>;
