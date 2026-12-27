import type { TimeGridViewProperties } from "@sharadox/calendar-web-library/time-grid-view/type";

export interface DayViewProperties extends Omit<TimeGridViewProperties, "days"> {
  /** The day shown (an ISO date). */
  date: string;
}
