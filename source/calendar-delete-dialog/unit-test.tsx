import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { ToastProvider } from "@sharadox/interface-web-library/toast";
import { CalendarDeleteDialog } from "@sharadox/calendar-web-library/calendar-delete-dialog";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});
afterEach(cleanup);

const dialog = (onDelete: () => Promise<boolean>, onClose = vi.fn()) => {
  render(
    <ToastProvider label="Notifications" dismissLabel="Dismiss">
      <CalendarDeleteDialog open locale="en" name="Work" onDelete={onDelete} onClose={onClose} />
    </ToastProvider>,
  );
  return onClose;
};

test("warns that every event goes with it, then deletes and closes", async () => {
  const onDelete = vi.fn(async () => true);
  const onClose = dialog(onDelete);
  expect(screen.getByRole("heading", { name: "Delete Work" })).toBeTruthy();
  expect(screen.getByText(/Every event in this calendar is deleted with it/)).toBeTruthy();
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
  });
  expect(onDelete).toHaveBeenCalled();
  expect(onClose).toHaveBeenCalled();
  expect(screen.getByText("Deleted.")).toBeTruthy();
});

test("a refused or failed delete stays and says so; Cancel closes", async () => {
  const onDelete = vi.fn(async () => false);
  const onClose = dialog(onDelete);
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
  });
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByText("That didn't work. Please try again.")).toBeTruthy();
  onDelete.mockRejectedValueOnce(new Error("offline"));
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
  });
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onClose).toHaveBeenCalled();
});
