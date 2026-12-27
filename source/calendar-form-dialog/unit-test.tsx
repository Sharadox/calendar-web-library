import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { ToastProvider } from "@sharadox/interface-web-library/toast";
import { CalendarFormDialog } from "@sharadox/calendar-web-library/calendar-form-dialog";
import type { CalendarFormDialogProperties } from "@sharadox/calendar-web-library/calendar-form-dialog/type";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});
afterEach(cleanup);

const form = (overrides: Partial<CalendarFormDialogProperties> = {}) => {
  const properties: CalendarFormDialogProperties = {
    open: true,
    locale: "en",
    mode: "add",
    onSave: vi.fn(async () => true),
    onClose: vi.fn(),
    ...overrides,
  };
  const view = render(
    <ToastProvider label="Notifications" dismissLabel="Dismiss">
      <CalendarFormDialog {...properties} />
    </ToastProvider>,
  );
  return { ...properties, view };
};
const save = async (name = "Save") => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};

test("adds a calendar with its name, color and description, every field marked end-to-end encrypted", async () => {
  const { onSave, onClose } = form();
  expect(screen.getByRole("heading", { name: "Add Calendar" })).toBeTruthy();
  expect(
    [...document.querySelectorAll("[data-encryption]")].map((badge) => badge.getAttribute("data-encryption")),
  ).toEqual(["end-to-end", "end-to-end", "end-to-end"]);
  expect(screen.getAllByRole("button", { name: "End-to-End Encrypted" })).toHaveLength(3);
  const colors = screen.getByRole("radiogroup", { name: "Color" });
  expect(
    within(colors)
      .getAllByRole("radio")
      .map((radio) => radio.getAttribute("aria-label")),
  ).toEqual(["Blue", "Green", "Red", "Orange", "Purple", "Teal", "Pink", "Gray"]);
  expect(within(colors).getByRole("radio", { name: "Blue" })).toHaveProperty("checked", true);
  fireEvent.change(screen.getByRole("textbox", { name: "Name" }), { target: { value: " Work " } });
  fireEvent.click(within(colors).getByRole("radio", { name: "Green" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Description" }), { target: { value: "Clients." } });
  await save();
  expect(onSave).toHaveBeenCalledWith({ name: "Work", color: "#2e7d32", description: "Clients." });
  expect(onClose).toHaveBeenCalled();
  expect(screen.getByText("Saved.")).toBeTruthy();
});

test("a name is required, said as soon as it is left empty", async () => {
  const { onSave } = form();
  const name = screen.getByRole("textbox", { name: "Name" });
  expect(screen.queryByText("Give the calendar a name.")).toBeNull();
  await save();
  expect(screen.getByText("Give the calendar a name.")).toBeTruthy();
  expect(onSave).not.toHaveBeenCalled();
  fireEvent.change(name, { target: { value: "Home" } });
  expect(screen.queryByText("Give the calendar a name.")).toBeNull();
  fireEvent.change(name, { target: { value: "  " } });
  expect(screen.getByText("Give the calendar a name.")).toBeTruthy();
});

test("edits a calendar, keeping a color an import brought; a refusal keeps it open", async () => {
  const onSave = vi.fn(async () => false);
  const { onClose } = form({
    mode: "edit",
    locale: "pt",
    onSave,
    value: { name: "Família", color: "#123456", description: "" },
  });
  expect(screen.getAllByRole("button", { name: "Encriptado de Ponta a Ponta" })).toHaveLength(3);
  expect(screen.getByRole("heading", { name: "Editar Calendário" })).toBeTruthy();
  expect(screen.getByRole("radio", { name: "Cor Própria" })).toHaveProperty("checked", true);
  await save("Guardar");
  expect(onSave).toHaveBeenCalledWith({ name: "Família", color: "#123456", description: "" });
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByText("Não resultou. Tente novamente.")).toBeTruthy();
  onSave.mockRejectedValueOnce(new Error("offline"));
  await save("Guardar");
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(onClose).toHaveBeenCalled();
});

test("opening again starts from the value given", () => {
  const { view, onClose } = form({ value: { name: "One", color: "#1565c0", description: "" } });
  fireEvent.change(screen.getByRole("textbox", { name: "Name" }), { target: { value: "Changed" } });
  const again = (open: boolean) => (
    <ToastProvider label="Notifications" dismissLabel="Dismiss">
      <CalendarFormDialog
        open={open}
        locale="en"
        mode="edit"
        value={{ name: "Two", color: "#1565c0", description: "" }}
        onSave={vi.fn(async () => true)}
        onClose={onClose}
      />
    </ToastProvider>
  );
  view.rerender(again(false));
  view.rerender(again(true));
  expect((screen.getByRole("textbox", { name: "Name" }) as HTMLInputElement).value).toBe("Two");
});
