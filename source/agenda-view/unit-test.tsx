import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { AgendaView } from "@sharadox/calendar-web-library/agenda-view";
import type { ViewOccurrence } from "@sharadox/calendar-web-library/occurrence-layout/type";

afterEach(cleanup);

const occurrence = (overrides: Partial<ViewOccurrence>): ViewOccurrence => ({
  eventId: "event",
  folderId: "folder",
  start: "2027-07-05T08:00:00Z",
  end: "2027-07-05T09:00:00Z",
  allDay: false,
  recurring: false,
  title: "Dentist",
  color: "#1565c0",
  ...overrides,
});

test("the coming days with events, grouped by day, each event with its time and color", () => {
  const onOccurrenceSelect = vi.fn();
  render(
    <AgendaView
      locale="en"
      timeZone="Europe/Lisbon"
      date="2027-07-05"
      today="2027-07-05"
      days={7}
      onOccurrenceSelect={onOccurrenceSelect}
      occurrences={[
        occurrence({ eventId: "dinner", title: "Dinner", start: "2027-07-07T19:00:00Z", end: "2027-07-07T21:00:00Z" }),
        occurrence({ eventId: "dentist", recurring: true }),
        occurrence({
          eventId: "trip",
          title: "Trip",
          allDay: true,
          start: "2027-07-05",
          end: "2027-07-06",
          color: "red",
        }),
        occurrence({ eventId: "later", title: "Later", start: "2027-07-20T08:00:00Z", end: "2027-07-20T09:00:00Z" }),
      ]}
    />,
  );
  const list = screen.getByRole("region", { name: "Coming Events" });
  expect(
    within(list)
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent),
  ).toEqual(["Monday, July 5, 2027Today", "Wednesday, July 7, 2027"]);
  const monday = within(list).getAllByRole("list")[0]!;
  const items = within(monday).getAllByRole("button");
  expect(items.map((item) => item.textContent)).toEqual(["All DayTrip", "9:00\u2009–\u200910:00 AMDentistRepeats"]);
  expect(items[0]!.style.getPropertyValue("--occurrence-color")).toBe("red");
  fireEvent.click(items[1]!);
  expect(onOccurrenceSelect).toHaveBeenCalledWith(expect.objectContaining({ eventId: "dentist" }));
  expect(screen.queryByText("Later")).toBeNull();
});

test("says so when nothing is coming, in the reader's language", () => {
  render(<AgendaView locale="pt" timeZone="UTC" date="2027-07-05" today="2027-07-01" occurrences={[]} />);
  expect(screen.getByRole("heading", { name: "Sem Eventos Próximos" })).toBeTruthy();
});

test("without a callback, pressing an event does nothing", () => {
  render(<AgendaView locale="en" timeZone="UTC" date="2027-07-05" today="2027-07-01" occurrences={[occurrence({})]} />);
  fireEvent.click(screen.getByRole("button", { name: /Dentist/ }));
  expect(screen.getByRole("heading", { level: 3 }).textContent).toBe("Monday, July 5, 2027");
});
