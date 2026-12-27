import type { TimeGridViewProperties } from "@sharadox/calendar-web-library/time-grid-view/type";

export interface WeekViewProperties extends Omit<TimeGridViewProperties, "days"> {
  /** A day of the week shown (an ISO date). */
  date: string;
  /** The first day of the week: 0 Sunday, 1 Monday (the default)… */
  weekStart?: number;
}
