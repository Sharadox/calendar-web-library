"use client";
import { TimeGridView } from "@sharadox/calendar-web-library/time-grid-view";
import type { DayViewProperties } from "@sharadox/calendar-web-library/day-view/type";

/**
 * One day on the hour grid (see `TimeGridView`).
 *
 * @example
 * <DayView locale="en" timeZone="Europe/Lisbon" date={date} today={today} occurrences={occurrences} onCreate={create} />
 */
export function DayView({ date, ...grid }: DayViewProperties) {
  return <TimeGridView {...grid} days={[date]} />;
}
