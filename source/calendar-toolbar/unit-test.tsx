import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { CalendarToolbar } from "@sharadox/calendar-web-library/calendar-toolbar";
import type { CalendarToolbarProperties } from "@sharadox/calendar-web-library/calendar-toolbar/type";

afterEach(cleanup);

const toolbar = (overrides: Partial<CalendarToolbarProperties> = {}) => {
  const properties: CalendarToolbarProperties = {
    locale: "en",
    view: "month",
    date: "2027-07-07",
    today: "2027-07-20",
    onViewChange: vi.fn(),
    onDateChange: vi.fn(),
    ...overrides,
  };
  render(<CalendarToolbar {...properties} />);
  return properties;
};

test("names the period and moves it with Today, Previous and Next", () => {
  const { onDateChange } = toolbar();
  expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("July 2027");
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(onDateChange).toHaveBeenLastCalledWith("2027-08-07");
  fireEvent.click(screen.getByRole("button", { name: "Previous" }));
  expect(onDateChange).toHaveBeenLastCalledWith("2027-06-07");
  fireEvent.click(screen.getByRole("button", { name: "Today" }));
  expect(onDateChange).toHaveBeenLastCalledWith("2027-07-20");
});

test("switches between Month, Week, Day and Agenda", () => {
  const { onViewChange } = toolbar({ view: "week", locale: "pt" });
  expect(screen.getByRole("tab", { name: "Semana" }).getAttribute("aria-selected")).toBe("true");
  expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("5–11 de julho de 2027");
  fireEvent.click(screen.getByRole("tab", { name: "Agenda" }));
  expect(onViewChange).toHaveBeenLastCalledWith("agenda");
  fireEvent.click(screen.getByRole("button", { name: "Seguinte" }));
  expect(screen.queryByRole("button", { name: "Criar Evento" })).toBeNull();
});

test("offers only the views asked for, and Create Event when it can create", () => {
  const onCreate = vi.fn();
  toolbar({ views: ["day", "agenda"], onCreate, view: "day", weekStart: 0 });
  expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Day", "Agenda"]);
  fireEvent.click(screen.getByRole("button", { name: "Create Event" }));
  expect(onCreate).toHaveBeenCalled();
});
