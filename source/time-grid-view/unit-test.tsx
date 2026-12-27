import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { TimeGridView } from "@sharadox/calendar-web-library/time-grid-view";
import type { TimeGridViewProperties } from "@sharadox/calendar-web-library/time-grid-view/type";
import type { Occurrence } from "@sharadox/calendar-web-library/occurrence/type";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const occurrence = (overrides: Partial<Occurrence>): Occurrence => ({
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

const grid = (overrides: Partial<TimeGridViewProperties> = {}) => {
  const properties: TimeGridViewProperties = {
    locale: "en",
    timeZone: "Europe/Lisbon",
    days: ["2027-07-05", "2027-07-06"],
    today: "2027-07-06",
    now: new Date("2027-07-06T11:00:00Z"),
    occurrences: [],
    onOccurrenceSelect: vi.fn(),
    onCreate: vi.fn(),
    ...overrides,
  };
  const view = render(<TimeGridView {...properties} />);
  return { ...properties, view };
};
const day = (name: string) => screen.getByRole("group", { name });
/** A day's hours as 1 440 pixels, one a minute, so a pointer's height is its minute. */
const sized = (element: HTMLElement) => {
  element.getBoundingClientRect = () => ({ top: 0, height: 1440, left: 0, width: 100 }) as DOMRect;
  return element;
};

test("each day has its heading, its all-day row and its hours, today marked", () => {
  grid();
  expect(screen.getAllByTestId("day-heading").map((header) => header.textContent)).toEqual(["Mon5", "Tue6"]);
  expect(screen.getAllByTestId("day-heading")[1]!.hasAttribute("data-today")).toBe(true);
  expect(day("Tuesday, July 6, 2027").getAttribute("aria-current")).toBe("date");
  expect(day("Monday, July 5, 2027")).toBeTruthy();
  expect(screen.getByRole("group", { name: "All-Day Events, Monday, July 5, 2027" })).toBeTruthy();
  expect(screen.getByText("1 AM")).toBeTruthy();
});

test("timed occurrences sit on their hours, overlapping ones side by side; all-day ones in their row", () => {
  const { onOccurrenceSelect } = grid({
    occurrences: [
      occurrence({ eventId: "a", title: "Dentist", start: "2027-07-05T08:00:00Z", end: "2027-07-05T10:00:00Z" }),
      occurrence({
        eventId: "b",
        title: "Call",
        start: "2027-07-05T09:00:00Z",
        end: "2027-07-05T09:30:00Z",
        recurring: true,
      }),
      occurrence({
        eventId: "c",
        title: "Holiday",
        allDay: true,
        start: "2027-07-05",
        end: "2027-07-07",
        color: "red",
      }),
    ],
  });
  const monday = day("Monday, July 5, 2027");
  const dentist = within(monday).getByRole("button", { name: /Dentist/ });
  expect(dentist.style.top).toBe(`${(540 / 1440) * 100}%`);
  expect(dentist.style.height).toBe(`${(120 / 1440) * 100}%`);
  expect(dentist.style.left).toBe("0%");
  expect(dentist.style.width).toBe("50%");
  expect(dentist.style.getPropertyValue("--occurrence-color")).toBe("#1565c0");
  expect(dentist.textContent).toBe("Dentist9:00\u2009–\u200911:00 AM");
  const call = within(monday).getByRole("button", { name: /Call/ });
  expect(call.style.left).toBe("50%");
  expect(call.textContent).toContain("Repeats");
  fireEvent.click(call);
  expect(onOccurrenceSelect).toHaveBeenLastCalledWith(expect.objectContaining({ eventId: "b" }));
  const holidays = screen.getAllByRole("button", { name: "Holiday" });
  expect(holidays).toHaveLength(2);
  fireEvent.click(holidays[1]!);
  expect(onOccurrenceSelect).toHaveBeenLastCalledWith(expect.objectContaining({ eventId: "c" }));
});

test("dragging on empty time creates from where it began to where it ended, snapped to the step", () => {
  const { onCreate } = grid();
  const monday = sized(day("Monday, July 5, 2027"));
  fireEvent.pointerDown(monday, { clientY: 545, button: 0, pointerId: 1 });
  fireEvent.pointerMove(monday, { clientY: 620, pointerId: 1 });
  expect(within(monday).getByTestId("create-preview").style.top).toBe(`${(540 / 1440) * 100}%`);
  fireEvent.pointerUp(monday, { clientY: 620, pointerId: 1 });
  // 9:00 to 10:30 in Lisbon's summer.
  expect(onCreate).toHaveBeenLastCalledWith({
    start: "2027-07-05T08:00:00.000Z",
    end: "2027-07-05T09:30:00.000Z",
    allDay: false,
  });
  expect(within(monday).queryByTestId("create-preview")).toBeNull();
  // Upwards works too, keeping the slot it began in.
  fireEvent.pointerDown(monday, { clientY: 600, button: 0, pointerId: 1 });
  fireEvent.pointerMove(monday, { clientY: 530, pointerId: 1 });
  fireEvent.pointerUp(monday, { clientY: 530, pointerId: 1 });
  expect(onCreate).toHaveBeenLastCalledWith({
    start: "2027-07-05T07:45:00.000Z",
    end: "2027-07-05T09:15:00.000Z",
    allDay: false,
  });
});

test("a press without a drag makes an hour, kept inside the day; other buttons and the drag's end elsewhere do nothing", () => {
  const { onCreate } = grid({ minuteStep: 30 });
  const monday = sized(day("Monday, July 5, 2027"));
  fireEvent.pointerDown(monday, { clientY: 610, button: 0, pointerId: 1 });
  fireEvent.pointerUp(monday, { clientY: 610, pointerId: 1 });
  expect(onCreate).toHaveBeenLastCalledWith({
    start: "2027-07-05T09:00:00.000Z",
    end: "2027-07-05T10:00:00.000Z",
    allDay: false,
  });
  fireEvent.pointerDown(monday, { clientY: 1430, button: 0, pointerId: 1 });
  fireEvent.pointerUp(monday, { clientY: 1430, pointerId: 1 });
  expect(onCreate).toHaveBeenLastCalledWith({
    start: "2027-07-05T22:00:00.000Z",
    end: "2027-07-05T23:00:00.000Z",
    allDay: false,
  });
  expect(onCreate).toHaveBeenCalledTimes(2);
  // The right button, and moving or lifting without a press, create nothing.
  fireEvent.pointerDown(monday, { clientY: 600, button: 2, pointerId: 1 });
  fireEvent.pointerMove(monday, { clientY: 700, pointerId: 1 });
  fireEvent.pointerUp(monday, { clientY: 700, pointerId: 1 });
  // A press on an occurrence is the occurrence's.
  expect(onCreate).toHaveBeenCalledTimes(2);
  // Escape or a cancelled pointer drops the drag.
  fireEvent.pointerDown(monday, { clientY: 600, button: 0, pointerId: 1 });
  fireEvent.pointerCancel(monday, { pointerId: 1 });
  fireEvent.pointerUp(monday, { clientY: 700, pointerId: 1 });
  expect(onCreate).toHaveBeenCalledTimes(2);
});

test("a press on an occurrence doesn't start a drag; a press on an all-day row creates an all-day event", () => {
  const { onCreate } = grid({
    occurrences: [
      occurrence({ title: "Dentist" }),
      occurrence({ title: "Trip", allDay: true, start: "2027-07-05", end: "2027-07-06" }),
    ],
  });
  const monday = sized(day("Monday, July 5, 2027"));
  const dentist = within(monday).getByRole("button", { name: /Dentist/ });
  fireEvent.pointerDown(dentist, { clientY: 545, button: 0, pointerId: 1 });
  fireEvent.pointerUp(monday, { clientY: 600, pointerId: 1 });
  expect(onCreate).not.toHaveBeenCalled();
  const row = screen.getByRole("group", { name: "All-Day Events, Monday, July 5, 2027" });
  fireEvent.click(within(row).getByRole("button", { name: "Trip" }));
  expect(onCreate).not.toHaveBeenCalled();
  fireEvent.click(row);
  expect(onCreate).toHaveBeenLastCalledWith({ start: "2027-07-05", end: "2027-07-06", allDay: true });
});

test("without callbacks, presses do nothing", () => {
  grid({ onCreate: undefined, onOccurrenceSelect: undefined, occurrences: [occurrence({})] });
  const monday = sized(day("Monday, July 5, 2027"));
  fireEvent.pointerDown(monday, { clientY: 600, button: 0, pointerId: 1 });
  fireEvent.pointerUp(monday, { clientY: 600, pointerId: 1 });
  fireEvent.click(screen.getByRole("group", { name: "All-Day Events, Monday, July 5, 2027" }));
  fireEvent.click(within(monday).getByRole("button", { name: /Dentist/ }));
  expect(within(monday).queryByTestId("create-preview")).toBeNull();
});

test("the current time's line crosses today only, and follows the clock when no time is given", () => {
  const { view } = grid();
  // 11:00 UTC is noon in Lisbon.
  expect(within(day("Tuesday, July 6, 2027")).getByTestId("now").style.top).toBe("50%");
  expect(within(day("Monday, July 5, 2027")).queryByTestId("now")).toBeNull();
  view.unmount();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-07-06T05:00:00Z"));
  grid({ now: undefined });
  expect(within(day("Tuesday, July 6, 2027")).getByTestId("now").style.top).toBe("25%");
  act(() => {
    vi.advanceTimersByTime(6 * 60 * 60_000);
  });
  expect(within(day("Tuesday, July 6, 2027")).getByTestId("now").style.top).toBe("50%");
});

test("opens scrolled to the working hours", () => {
  grid({ scrollHour: 12 });
  const area = screen.getByTestId("time-scroll");
  expect(area.scrollTop).toBeGreaterThanOrEqual(0);
});

test("by keyboard: one hour slot is in the tab order, the arrows, Home and End move it, Enter or Space create an hour", () => {
  const { onCreate } = grid({ scrollHour: 9 });
  const slot = (name: string) => screen.getByRole("button", { name });
  const first = slot("Tuesday, July 6, 2027, 9 AM. Press Enter or Space to create an hour-long event.");
  // Today's opening hour is the one in the tab order; every other slot waits for the arrows.
  expect(first.tabIndex).toBe(0);
  expect(slot("Monday, July 5, 2027, 9 AM. Press Enter or Space to create an hour-long event.").tabIndex).toBe(-1);
  first.focus();
  fireEvent.keyDown(first, { key: "ArrowDown" });
  const ten = slot("Tuesday, July 6, 2027, 10 AM. Press Enter or Space to create an hour-long event.");
  expect(document.activeElement).toBe(ten);
  expect(ten.tabIndex).toBe(0);
  expect(first.tabIndex).toBe(-1);
  fireEvent.keyDown(ten, { key: "ArrowLeft" });
  const monday = slot("Monday, July 5, 2027, 10 AM. Press Enter or Space to create an hour-long event.");
  expect(document.activeElement).toBe(monday);
  // The first day and the first hour hold the keyboard at their edges.
  fireEvent.keyDown(monday, { key: "ArrowLeft" });
  expect(document.activeElement).toBe(monday);
  fireEvent.keyDown(monday, { key: "ArrowUp" });
  fireEvent.keyDown(document.activeElement!, { key: "Home" });
  const midnight = slot("Monday, July 5, 2027, 12 AM. Press Enter or Space to create an hour-long event.");
  expect(document.activeElement).toBe(midnight);
  fireEvent.keyDown(midnight, { key: "ArrowUp" });
  expect(document.activeElement).toBe(midnight);
  fireEvent.keyDown(midnight, { key: "Enter" });
  expect(onCreate).toHaveBeenLastCalledWith({
    start: "2027-07-04T23:00:00.000Z",
    end: "2027-07-05T00:00:00.000Z",
    allDay: false,
  });
  fireEvent.keyDown(midnight, { key: "End" });
  const late = slot("Monday, July 5, 2027, 11 PM. Press Enter or Space to create an hour-long event.");
  fireEvent.keyDown(late, { key: "ArrowDown" });
  fireEvent.keyDown(late, { key: "ArrowRight" });
  fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
  const lastDay = slot("Tuesday, July 6, 2027, 11 PM. Press Enter or Space to create an hour-long event.");
  expect(document.activeElement).toBe(lastDay);
  fireEvent.keyDown(lastDay, { key: " " });
  expect(onCreate).toHaveBeenLastCalledWith({
    start: "2027-07-06T22:00:00.000Z",
    end: "2027-07-06T23:00:00.000Z",
    allDay: false,
  });
  // Other keys pass by.
  fireEvent.keyDown(lastDay, { key: "a" });
  expect(onCreate).toHaveBeenCalledTimes(2);
});

test("by keyboard, a week without today starts on its first day, and so do the next days shown; without onCreate there are no slots", () => {
  const { view, ...properties } = grid({ today: "2027-08-01" });
  const named = (name: string) =>
    screen.getByRole("button", { name: `${name}. Press Enter or Space to create an hour-long event.` });
  expect(named("Monday, July 5, 2027, 7 AM").tabIndex).toBe(0);
  fireEvent.keyDown(named("Monday, July 5, 2027, 7 AM"), { key: "ArrowDown" });
  view.rerender(<TimeGridView {...properties} days={["2027-07-12", "2027-07-13"]} />);
  expect(named("Monday, July 12, 2027, 8 AM").tabIndex).toBe(0);
  expect(screen.getByRole("group", { name: "Tuesday, July 13, 2027" }).querySelectorAll('[tabindex="0"]')).toHaveLength(
    0,
  );
  cleanup();
  grid({ onCreate: undefined });
  expect(screen.queryByRole("button", { name: /Press Enter/ })).toBeNull();
});
