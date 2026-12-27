import { CALENDAR_WORDS, say } from "@sharadox/calendar-web-library/calendar-words";
import type { CalendarLocale } from "@sharadox/calendar-web-library/calendar-words/type";
import type { CalendarColor } from "@sharadox/calendar-web-library/calendar-color/type";

/** The colors offered for a calendar, each dark enough for white words on it (4.5 to 1). */
export const CALENDAR_COLORS: readonly CalendarColor[] = [
  { key: "blue", value: "#1565c0" },
  { key: "green", value: "#2e7d32" },
  { key: "red", value: "#c62828" },
  { key: "orange", value: "#b45309" },
  { key: "purple", value: "#6a3fb5" },
  { key: "teal", value: "#00796b" },
  { key: "pink", value: "#ad1457" },
  { key: "gray", value: "#545454" },
];

/**
 * A calendar color's name, read aloud by its swatch: one of those offered, or "Its Own Color" (one an import
 * brought).
 *
 * @example
 * colorName("#1565c0", "pt"); // "Azul"
 */
export function colorName(value: string, locale: CalendarLocale): string {
  const offered = CALENDAR_COLORS.find((color) => color.value === value.toLowerCase());
  return say(CALENDAR_WORDS.color[offered?.key ?? "other"], locale);
}
