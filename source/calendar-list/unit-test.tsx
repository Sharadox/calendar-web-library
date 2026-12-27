import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { ToastProvider } from "@sharadox/interface-web-library/toast";
import { CalendarList } from "@sharadox/calendar-web-library/calendar-list";
import type { CalendarListProperties } from "@sharadox/calendar-web-library/calendar-list/type";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});
afterEach(cleanup);

const list = (overrides: Partial<CalendarListProperties> = {}) => {
  const properties: CalendarListProperties = {
    locale: "en",
    calendars: [
      { id: "personal", name: "Personal", color: "#1565c0", visible: true },
      { id: "work", name: "Work", color: "#c62828", visible: false, shared: true, canDelete: false },
      {
        id: "family",
        name: "Family",
        color: "#2e7d32",
        visible: true,
        pending: true,
        sharer: { identifier: "ana", name: "Ana", fingerprint: "3F2A 91C0 0B1D 77E4 A0A0 1234 BEEF 0042" },
        canShare: false,
        canDelete: false,
      },
    ],
    onVisibleChange: vi.fn(async () => true),
    onAdd: vi.fn(),
    onRename: vi.fn(),
    onColor: vi.fn(),
    onShare: vi.fn(),
    onExport: vi.fn(),
    onDelete: vi.fn(),
    onAccept: vi.fn(async () => true),
    ...overrides,
  };
  render(
    <ToastProvider label="Notifications" dismissLabel="Dismiss">
      <CalendarList {...properties} />
    </ToastProvider>,
  );
  return properties;
};
const menu = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name: `More for ${name}` }));
  return screen.getAllByRole("menuitem").map((item) => item.textContent);
};

test("lists each calendar with its color, a box to show it, and its state", () => {
  const { onAdd } = list();
  expect(screen.getByRole("heading", { name: "Calendars" })).toBeTruthy();
  expect(screen.getByText(/Check one to show its events/)).toBeTruthy();
  const personal = screen.getByRole("checkbox", { name: "Personal" });
  expect(personal).toHaveProperty("checked", true);
  expect(screen.getByRole("checkbox", { name: /Work/ })).toHaveProperty("checked", false);
  expect(personal.closest("li")!.style.getPropertyValue("--calendar-color")).toBe("#1565c0");
  expect(within(screen.getByRole("checkbox", { name: /Work/ }).closest("li")!).getByText("Shared")).toBeTruthy();
  expect(
    within(screen.getByRole("checkbox", { name: /Family/ }).closest("li")!).getByText("Invitation Pending"),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Add Calendar" }));
  expect(onAdd).toHaveBeenCalled();
});

test("each calendar's menu offers only what this account may do", () => {
  const properties = list();
  expect(menu("Personal")).toEqual(["Rename", "Color", "Share", "Export", "Delete"]);
  fireEvent.click(screen.getByRole("menuitem", { name: "Rename" }));
  expect(properties.onRename).toHaveBeenCalledWith("personal");
  for (const [item, call] of [
    ["Color", properties.onColor],
    ["Share", properties.onShare],
    ["Export", properties.onExport],
    ["Delete", properties.onDelete],
  ] as const) {
    menu("Personal");
    fireEvent.click(screen.getByRole("menuitem", { name: item }));
    expect(call).toHaveBeenCalledWith("personal");
  }
  expect(menu("Work")).toEqual(["Rename", "Color", "Share", "Export"]);
  fireEvent.keyDown(document.activeElement!, { key: "Escape" });
  expect(menu("Family")).toEqual(["Accept Invitation", "Export"]);
});

test("Accept Invitation first shows who shared the calendar and their fingerprint, then accepts", async () => {
  const properties = list();
  menu("Family");
  fireEvent.click(screen.getByRole("menuitem", { name: "Accept Invitation" }));
  expect(properties.onAccept).not.toHaveBeenCalled();
  const dialog = screen.getByRole("dialog", { name: "Accept Family" });
  expect(dialog.hasAttribute("open")).toBe(true);
  expect(within(dialog).getByText("Ana")).toBeTruthy();
  expect(within(dialog).getByRole("group", { name: "Fingerprint of Ana" }).textContent).toContain("BEEF");
  fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  expect(document.querySelector("dialog[open]:not([data-closing])")).toBeNull();
  menu("Family");
  fireEvent.click(screen.getByRole("menuitem", { name: "Accept Invitation" }));
  await act(async () => {
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Accept" }));
  });
  expect(properties.onAccept).toHaveBeenCalledWith("family");
  expect(document.querySelector("dialog[open]:not([data-closing])")).toBeNull();
});

test("a pending calendar whose sharer isn't read yet waits for it in the dialog", () => {
  list({ calendars: [{ id: "family", name: "Family", color: "#2e7d32", visible: true, pending: true }] });
  menu("Family");
  fireEvent.click(screen.getByRole("menuitem", { name: "Accept Invitation" }));
  expect(screen.getByLabelText("Reading who shared it…")).toBeTruthy();
});

test("a box flips at once, and flips back with a notification when the change fails", async () => {
  let answer: (done: boolean) => void = () => {};
  const onVisibleChange = vi.fn(() => new Promise<boolean>((resolve) => (answer = resolve)));
  list({ onVisibleChange });
  const work = screen.getByRole("checkbox", { name: /Work/ });
  fireEvent.click(work);
  expect(work).toHaveProperty("checked", true);
  expect(onVisibleChange).toHaveBeenCalledWith("work", true);
  await act(async () => answer(false));
  expect(work).toHaveProperty("checked", false);
  expect(screen.getByText("That calendar couldn't be shown or hidden. Please try again.")).toBeTruthy();
  fireEvent.click(work);
  await act(async () => answer(true));
  expect(work).toHaveProperty("checked", true);
});

test("a change that throws, or answers at once, works the same", async () => {
  const onVisibleChange = vi.fn((): boolean => {
    throw new Error("offline");
  });
  list({ onVisibleChange, onAccept: undefined, locale: "pt" });
  const personal = screen.getByRole("checkbox", { name: "Personal" });
  await act(async () => {
    fireEvent.click(personal);
  });
  expect(personal).toHaveProperty("checked", true);
  expect(screen.getByText("Não foi possível mostrar ou esconder esse calendário. Tente novamente.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Mais para Family" }));
  expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toEqual(["Exportar"]);
});

test("says so when there are no calendars", () => {
  list({ calendars: [] });
  expect(screen.getByRole("heading", { name: "No Calendars" })).toBeTruthy();
});
