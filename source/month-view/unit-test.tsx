import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { MonthView } from "@sharadox/calendar-web-library/month-view";
import type { MonthViewProperties } from "@sharadox/calendar-web-library/month-view/type";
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

const month = (overrides: Partial<MonthViewProperties> = {}) => {
  const properties: MonthViewProperties = {
    locale: "en",
    timeZone: "Europe/Lisbon",
    date: "2027-07-07",
    today: "2027-07-20",
    occurrences: [],
    onDaySelect: vi.fn(),
    onOccurrenceSelect: vi.fn(),
    onDateChange: vi.fn(),
    ...overrides,
  };
  const view = render(<MonthView {...properties} />);
  return { ...properties, view };
};
const cell = (name: string) => screen.getByRole("gridcell", { name: new RegExp(`^${name}`) });

test("a grid of six weeks from the chosen weekday, today marked, other months' days set apart", () => {
  month();
  const grid = screen.getByRole("grid", { name: "July 2027" });
  expect(
    within(grid)
      .getAllByRole("columnheader")
      .map((header) => header.textContent),
  ).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
  const cells = within(grid).getAllByRole("gridcell");
  expect(cells).toHaveLength(42);
  expect(cells[0]!.getAttribute("aria-label")).toBe("Monday, June 28, 2027");
  expect(cells[0]!.hasAttribute("data-outside")).toBe(true);
  expect(cell("Tuesday, July 20, 2027").getAttribute("aria-current")).toBe("date");
  expect(cell("Wednesday, July 21, 2027").hasAttribute("aria-current")).toBe(false);
  // Today is the one the keyboard starts on.
  expect(cell("Tuesday, July 20, 2027").tabIndex).toBe(0);
  expect(cell("Wednesday, July 21, 2027").tabIndex).toBe(-1);
});

test("Sunday first in Portuguese, starting on the chosen day when today is in another month", () => {
  month({ locale: "pt", weekStart: 0, today: "2027-09-01" });
  expect(screen.getAllByRole("columnheader")[0]!.textContent).toBe("domingo");
  expect(screen.getByRole("grid", { name: "Julho de 2027" })).toBeTruthy();
  expect(screen.getByRole("gridcell", { name: /^Quarta-feira, 7 de julho/ }).tabIndex).toBe(0);
});

test("each day lists its occurrences as chips in their calendar's color, then +N More", () => {
  const { onDaySelect, onOccurrenceSelect } = month({
    maximumShown: 2,
    occurrences: [
      occurrence({ eventId: "late", title: "Dinner", start: "2027-07-05T19:00:00Z", end: "2027-07-05T21:00:00Z" }),
      occurrence({ eventId: "early", title: "Dentist", recurring: true }),
      occurrence({
        eventId: "trip",
        title: "Trip",
        allDay: true,
        start: "2027-07-04",
        end: "2027-07-06",
        color: "red",
      }),
      occurrence({ eventId: "far", title: "Far Away", start: "2027-10-05T08:00:00Z", end: "2027-10-05T09:00:00Z" }),
    ],
  });
  const day = cell("Monday, July 5, 2027");
  const chips = within(day).getAllByRole("button");
  expect(chips.map((chip) => chip.textContent)).toEqual(["Trip", "9:00 AMDentistRepeats", "+1 More"]);
  expect(chips[0]!.style.getPropertyValue("--occurrence-color")).toBe("red");
  expect(chips[0]!.hasAttribute("data-all-day")).toBe(true);
  // The arrows on a chip belong to the chip, not the grid.
  fireEvent.keyDown(chips[1]!, { key: "Enter" });
  expect(onDaySelect).not.toHaveBeenCalled();
  fireEvent.click(chips[1]!);
  expect(onOccurrenceSelect).toHaveBeenCalledWith(expect.objectContaining({ eventId: "early" }));
  expect(onDaySelect).not.toHaveBeenCalled();
  fireEvent.click(chips[2]!);
  expect(onDaySelect).toHaveBeenLastCalledWith("2027-07-05");
  expect(within(cell("Sunday, July 4, 2027")).getByRole("button", { name: "Trip" })).toBeTruthy();
  expect(screen.queryByText("Far Away")).toBeNull();
  fireEvent.click(day);
  expect(onDaySelect).toHaveBeenCalledTimes(2);
});

test("the arrows, Home, End, Page Up and Page Down move over the days; Enter and Space choose one", () => {
  const { onDaySelect, onDateChange } = month();
  const start = cell("Tuesday, July 20, 2027");
  start.focus();
  fireEvent.keyDown(start, { key: "ArrowRight" });
  expect(document.activeElement).toBe(cell("Wednesday, July 21, 2027"));
  fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
  expect(document.activeElement).toBe(cell("Wednesday, July 28, 2027"));
  fireEvent.keyDown(document.activeElement!, { key: "ArrowLeft" });
  fireEvent.keyDown(document.activeElement!, { key: "ArrowUp" });
  expect(document.activeElement).toBe(cell("Tuesday, July 20, 2027"));
  fireEvent.keyDown(document.activeElement!, { key: "Home" });
  expect(document.activeElement).toBe(cell("Monday, July 19, 2027"));
  fireEvent.keyDown(document.activeElement!, { key: "End" });
  expect(document.activeElement).toBe(cell("Sunday, July 25, 2027"));
  fireEvent.keyDown(document.activeElement!, { key: "Enter" });
  expect(onDaySelect).toHaveBeenLastCalledWith("2027-07-25");
  fireEvent.keyDown(document.activeElement!, { key: " " });
  expect(onDaySelect).toHaveBeenCalledTimes(2);
  fireEvent.keyDown(document.activeElement!, { key: "Tab" });
  expect(onDateChange).not.toHaveBeenCalled();
  // Leaving the month asks the application to show the next one.
  fireEvent.keyDown(document.activeElement!, { key: "PageDown" });
  expect(onDateChange).toHaveBeenLastCalledWith("2027-08-25");
  // Until the application shows August, the keyboard is still on July 25.
  fireEvent.keyDown(document.activeElement!, { key: "PageUp" });
  expect(onDateChange).toHaveBeenLastCalledWith("2027-06-25");
});

test("the keyboard follows the month the application then shows", () => {
  const { view, onDateChange } = month({ onDaySelect: undefined, onOccurrenceSelect: undefined });
  const start = cell("Tuesday, July 20, 2027");
  start.focus();
  fireEvent.keyDown(start, { key: "PageDown" });
  expect(onDateChange).toHaveBeenLastCalledWith("2027-08-20");
  view.rerender(
    <MonthView locale="en" timeZone="Europe/Lisbon" date="2027-08-20" today="2027-07-20" occurrences={[]} />,
  );
  expect(document.activeElement).toBe(cell("Friday, August 20, 2027"));
  // Without the callbacks, pressing does nothing.
  fireEvent.keyDown(document.activeElement!, { key: "Enter" });
  fireEvent.keyDown(document.activeElement!, { key: "PageDown" });
  // Another month chosen elsewhere moves the keyboard's day to it.
  view.rerender(
    <MonthView locale="en" timeZone="Europe/Lisbon" date="2027-11-03" today="2027-07-20" occurrences={[]} />,
  );
  expect(cell("Wednesday, November 3, 2027").tabIndex).toBe(0);
});
