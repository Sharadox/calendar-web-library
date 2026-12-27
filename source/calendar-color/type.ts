/** The colors offered for a calendar. */
export type CalendarColorKey = "blue" | "green" | "red" | "orange" | "purple" | "teal" | "pink" | "gray";

/** One color offered: its key (its words) and its CSS value. */
export interface CalendarColor {
  key: CalendarColorKey;
  value: string;
}
