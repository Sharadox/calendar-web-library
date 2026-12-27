import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { ToastProvider } from "@sharadox/interface-web-library/toast";
import { CalendarInvitationDialog } from "@sharadox/calendar-web-library/calendar-invitation-dialog";
import type { CalendarInvitationDialogProperties } from "@sharadox/calendar-web-library/calendar-invitation-dialog/type";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});
afterEach(cleanup);

const FINGERPRINT = "3F2A 91C0 0B1D 77E4 A0A0 1234 BEEF 0042";
const invitation = (overrides: Partial<CalendarInvitationDialogProperties> = {}) => {
  const properties: CalendarInvitationDialogProperties = {
    open: true,
    locale: "en",
    calendarName: "Family",
    sharer: { identifier: "ana", name: "Ana", fingerprint: FINGERPRINT },
    onAccept: vi.fn(async () => true),
    onClose: vi.fn(),
    ...overrides,
  };
  render(
    <ToastProvider label="Notifications" dismissLabel="Dismiss">
      <CalendarInvitationDialog {...properties} />
    </ToastProvider>,
  );
  return properties;
};
const press = async (name: string) => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};

test("shows who shared the calendar and their fingerprint to compare, before Accept", async () => {
  const { onAccept, onClose } = invitation();
  expect(screen.getByRole("heading", { name: "Accept Family" })).toBeTruthy();
  expect(screen.getByText("Ana")).toBeTruthy();
  expect(screen.getByText("ana")).toBeTruthy();
  const fingerprint = screen.getByRole("group", { name: "Fingerprint of Ana" });
  expect(
    within(fingerprint)
      .getAllByTestId("fingerprint-group")
      .map((group) => group.textContent),
  ).toEqual(FINGERPRINT.split(" "));
  expect(within(fingerprint).getByRole("button", { name: "Copy" })).toBeTruthy();
  expect(screen.getByText(/Compare it with the fingerprint Ana reads you from their Account Settings/)).toBeTruthy();
  await press("Accept");
  expect(onAccept).toHaveBeenCalled();
  expect(screen.getByText("Invitation accepted.")).toBeTruthy();
  expect(onClose).toHaveBeenCalled();
});

test("a sharer without a name is shown by their Identifier; Cancel leaves it pending", () => {
  const { onAccept, onClose } = invitation({
    locale: "pt",
    sharer: { identifier: "ana", fingerprint: FINGERPRINT },
  });
  expect(screen.getByRole("heading", { name: "Aceitar Family" })).toBeTruthy();
  expect(screen.getByRole("group", { name: "Impressão Digital de ana" })).toBeTruthy();
  expect(screen.getByText(/Compare-a com a impressão digital que ana lhe ler nas Definições da Conta/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(onClose).toHaveBeenCalled();
  expect(onAccept).not.toHaveBeenCalled();
});

test("while the sharer is read, their place waits and Accept can't be pressed", () => {
  const { onAccept } = invitation({ sharer: null });
  expect(screen.getByLabelText("Reading who shared it…")).toBeTruthy();
  const accept = screen.getByRole("button", { name: "Accept" }) as HTMLButtonElement;
  expect(accept.disabled).toBe(true);
  fireEvent.click(accept);
  expect(onAccept).not.toHaveBeenCalled();
});

test("a refused or failed Accept stays open and says so", async () => {
  const onAccept = vi.fn(async () => false);
  const { onClose } = invitation({ onAccept });
  await press("Accept");
  expect(screen.getByText("That didn't work. Please try again.")).toBeTruthy();
  onAccept.mockRejectedValueOnce(new Error("offline"));
  await press("Accept");
  expect(onClose).not.toHaveBeenCalled();
});
