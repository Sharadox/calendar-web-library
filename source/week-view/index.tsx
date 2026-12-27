"use client";
import { periodDays } from "@sharadox/calendar-web-library/calendar-period";
import { TimeGridView } from "@sharadox/calendar-web-library/time-grid-view";
import type { WeekViewProperties } from "@sharadox/calendar-web-library/week-view/type";

/**
 * A week on the hour grid, from the chosen weekday (see `TimeGridView`).
 *
 * @example
 * <WeekView locale="en" timeZone="Europe/Lisbon" date={date} today={today} occurrences={occurrences} onCreate={create} />
 */
export function WeekView({ date, weekStart = 1, ...grid }: WeekViewProperties) {
  return <TimeGridView {...grid} days={periodDays("week", date, weekStart)} />;
}
