import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { listOccurrences } from "@sharadox/calendar-web-library/occurrence-list";
import type { CalendarEvent } from "@sharadox/calendar-web-library/occurrence-list/type";
import type { Occurrence } from "@sharadox/calendar-web-library/occurrence/type";
import { AgendaView } from "@sharadox/calendar-web-library/agenda-view";
import { DayView } from "@sharadox/calendar-web-library/day-view";
import { MonthView } from "@sharadox/calendar-web-library/month-view";
import { WeekView } from "@sharadox/calendar-web-library/week-view";
// @ts-expect-error The views take the core's Occurrence: the interface's own copy of it is gone.
import type { ViewOccurrence } from "@sharadox/calendar-web-library/occurrence-layout/type";

afterEach(cleanup);

/** The type the views took before, so the line above is read (and its error expected). */
export type Former = ViewOccurrence;

const events: CalendarEvent[] = [
  {
    eventId: "dentist",
    folderId: "folder",
    title: "Dentist",
    color: "#1565c0",
    schedule: {
      start: "2027-07-05T08:00:00Z",
      end: "2027-07-05T09:00:00Z",
      timeZone: "Europe/Lisbon",
      allDay: false,
      rule: null,
      exclusions: [],
      reminders: [],
    },
  },
];

test("listOccurrences' output goes straight into the month, week, day and agenda views", () => {
  const occurrences: Occurrence[] = listOccurrences(events, {
    from: "2027-07-01T00:00:00Z",
    to: "2027-08-01T00:00:00Z",
    timeZone: "Europe/Lisbon",
  });
  const chosen: Occurrence[] = [];
  const onOccurrenceSelect = vi.fn((occurrence: Occurrence) => void chosen.push(occurrence));
  const common = {
    locale: "en",
    timeZone: "Europe/Lisbon",
    today: "2027-07-05",
    occurrences,
    onOccurrenceSelect,
  } as const;
  for (const view of [
    <MonthView key="month" {...common} date="2027-07-05" />,
    <WeekView key="week" {...common} date="2027-07-05" now={new Date("2027-07-05T12:00:00Z")} />,
    <DayView key="day" {...common} date="2027-07-05" now={new Date("2027-07-05T12:00:00Z")} />,
    <AgendaView key="agenda" {...common} date="2027-07-05" />,
  ]) {
    render(view);
    fireEvent.click(screen.getAllByRole("button", { name: /Dentist/ })[0]!);
    cleanup();
  }
  expect(chosen).toEqual([occurrences[0], occurrences[0], occurrences[0], occurrences[0]]);
});
