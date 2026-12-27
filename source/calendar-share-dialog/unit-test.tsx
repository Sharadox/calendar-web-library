import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { ToastProvider } from "@sharadox/interface-web-library/toast";
import { CalendarShareDialog } from "@sharadox/calendar-web-library/calendar-share-dialog";
import type {
  CalendarMember,
  CalendarShareDialogProperties,
} from "@sharadox/calendar-web-library/calendar-share-dialog/type";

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
const MEMBERS: CalendarMember[] = [
  {
    id: "me",
    identifier: "micael",
    name: "Micael",
    fingerprint: FINGERPRINT,
    owner: true,
    pending: false,
    you: true,
    permissions: { write: true, delete: true, share: true },
  },
  {
    id: "ana",
    identifier: "ana",
    fingerprint: "AAAA BBBB CCCC DDDD EEEE FFFF 0000 1111",
    owner: false,
    pending: true,
    permissions: { write: true, delete: false, share: false },
  },
];

const share = (overrides: Partial<CalendarShareDialogProperties> = {}) => {
  const properties: CalendarShareDialogProperties = {
    open: true,
    locale: "en",
    calendarName: "Family",
    members: MEMBERS,
    canShare: true,
    onFind: vi.fn(async (identifier: string) =>
      identifier === "rui" ? { identifier: "rui", name: "Rui", fingerprint: FINGERPRINT } : null,
    ),
    onShare: vi.fn(async () => true),
    onMemberSet: vi.fn(async () => true),
    onMemberRemove: vi.fn(async () => true),
    onClose: vi.fn(),
    ...overrides,
  };
  render(
    <ToastProvider label="Notifications" dismissLabel="Dismiss">
      <CalendarShareDialog {...properties} />
    </ToastProvider>,
  );
  return properties;
};
const find = async (identifier: string) => {
  fireEvent.change(screen.getByRole("textbox", { name: "Identifier" }), { target: { value: identifier } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Find" }));
  });
};
const member = (name: string) => screen.getByRole("listitem", { name });

test("finds an account by Identifier, shows its fingerprint to compare, and shares with the permissions chosen", async () => {
  const { onFind, onShare } = share();
  expect(screen.getByRole("heading", { name: "Share Family" })).toBeTruthy();
  expect(screen.getByText(/We never search by email/)).toBeTruthy();
  await find(" nobody ");
  expect(onFind).toHaveBeenLastCalledWith("nobody");
  expect(screen.getByText("No account has that Identifier.")).toBeTruthy();
  fireEvent.change(screen.getByRole("textbox", { name: "Identifier" }), { target: { value: "" } });
  expect(screen.queryByText("No account has that Identifier.")).toBeNull();
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Find" }));
  });
  expect(onFind).toHaveBeenCalledTimes(1);
  await find("rui");
  const found = screen.getByRole("region", { name: "Rui" });
  expect(within(found).getAllByTestId("fingerprint-group")).toHaveLength(8);
  expect(within(found).getByText(/read you the fingerprint/)).toBeTruthy();
  expect(within(found).getByText("They'll be able to read everything in this calendar.")).toBeTruthy();
  const read = within(found).getByRole("checkbox", { name: "Read" });
  expect(read).toHaveProperty("checked", true);
  expect(read).toHaveProperty("disabled", true);
  fireEvent.click(within(found).getByRole("checkbox", { name: "Write" }));
  fireEvent.click(within(found).getByRole("checkbox", { name: "Share" }));
  await act(async () => {
    fireEvent.click(within(found).getByRole("button", { name: "Share" }));
  });
  expect(onShare).toHaveBeenCalledWith(
    { identifier: "rui", name: "Rui", fingerprint: FINGERPRINT },
    { write: true, delete: false, share: true },
  );
  expect(screen.getByText("Shared.")).toBeTruthy();
  expect(screen.queryByRole("region", { name: "Rui" })).toBeNull();
});

test("an account without a name is shown by its Identifier", async () => {
  share({ onFind: vi.fn(async () => ({ identifier: "nameless", fingerprint: FINGERPRINT })) });
  await find("nameless");
  const found = screen.getByRole("region", { name: "nameless" });
  expect(within(found).getByRole("group", { name: "Permissions of nameless" })).toBeTruthy();
});

test("a failed find or share says so", async () => {
  const onFind = vi.fn(async () => {
    throw new Error("offline");
  });
  share({ onFind });
  await find("rui");
  expect(screen.getByText("That didn't work. Please try again.")).toBeTruthy();
  cleanup();
  const onShare = vi.fn(async () => false);
  share({ onShare });
  await find("rui");
  fireEvent.click(within(screen.getByRole("region", { name: "Rui" })).getByRole("checkbox", { name: "Delete" }));
  await act(async () => {
    fireEvent.click(within(screen.getByRole("region", { name: "Rui" })).getByRole("button", { name: "Share" }));
  });
  expect(onShare).toHaveBeenCalledWith(expect.anything(), { write: false, delete: true, share: false });
  expect(screen.getByRole("region", { name: "Rui" })).toBeTruthy();
  onShare.mockRejectedValueOnce(new Error("offline"));
  await act(async () => {
    fireEvent.click(within(screen.getByRole("region", { name: "Rui" })).getByRole("button", { name: "Share" }));
  });
  expect(screen.getByRole("region", { name: "Rui" })).toBeTruthy();
});

test("lists every member with their fingerprint and state; the owner and you can't be changed", () => {
  share();
  const owner = member("Micael");
  expect(within(owner).getByText("Owner")).toBeTruthy();
  expect(within(owner).getByText("You")).toBeTruthy();
  expect(within(owner).getAllByTestId("fingerprint-group")[0]!.textContent).toBe("3F2A");
  expect(within(owner).queryByRole("checkbox", { name: "Write" })).toBeNull();
  expect(within(owner).queryByRole("button", { name: "Remove" })).toBeNull();
  const ana = member("ana");
  expect(within(ana).getByText("Invitation Pending")).toBeTruthy();
  expect(within(ana).getByRole("checkbox", { name: "Write" })).toHaveProperty("checked", true);
});

test("a permission changes at once, and goes back with a notification when refused", async () => {
  let answer: (done: boolean) => void = () => {};
  const onMemberSet = vi.fn(() => new Promise<boolean>((resolve) => (answer = resolve)));
  share({ onMemberSet });
  const write = within(member("ana")).getByRole("checkbox", { name: "Write" });
  fireEvent.click(write);
  expect(write).toHaveProperty("checked", false);
  expect(onMemberSet).toHaveBeenLastCalledWith("ana", { write: false, delete: false, share: false });
  await act(async () => answer(false));
  expect(write).toHaveProperty("checked", true);
  expect(screen.getByText("That didn't work. Please try again.")).toBeTruthy();
  fireEvent.click(within(member("ana")).getByRole("checkbox", { name: "Share" }));
  await act(async () => answer(true));
  expect(within(member("ana")).getByRole("checkbox", { name: "Share" })).toHaveProperty("checked", true);
  expect(screen.getByText("Saved.")).toBeTruthy();
  onMemberSet.mockImplementationOnce(async () => {
    throw new Error("offline");
  });
  await act(async () => {
    fireEvent.click(within(member("ana")).getByRole("checkbox", { name: "Delete" }));
  });
  expect(within(member("ana")).getByRole("checkbox", { name: "Delete" })).toHaveProperty("checked", false);
});

test("Remove explains the key's rotation first, then takes the member away at once", async () => {
  let answer: (done: boolean) => void = () => {};
  const onMemberRemove = vi.fn(() => new Promise<boolean>((resolve) => (answer = resolve)));
  share({ onMemberRemove });
  fireEvent.click(within(member("ana")).getByRole("button", { name: "Remove" }));
  expect(within(member("ana")).getByText(/We then make a new key for it/)).toBeTruthy();
  fireEvent.click(within(member("ana")).getByRole("button", { name: "Cancel" }));
  expect(within(member("ana")).queryByText(/We then make a new key for it/)).toBeNull();
  fireEvent.click(within(member("ana")).getByRole("button", { name: "Remove" }));
  fireEvent.click(within(member("ana")).getByRole("button", { name: "Remove ana" }));
  expect(screen.queryByRole("listitem", { name: "ana" })).toBeNull();
  await act(async () => answer(false));
  expect(member("ana")).toBeTruthy();
  expect(screen.getByText("That didn't work. Please try again.")).toBeTruthy();
  fireEvent.click(within(member("ana")).getByRole("button", { name: "Remove" }));
  fireEvent.click(within(member("ana")).getByRole("button", { name: "Remove ana" }));
  await act(async () => answer(true));
  expect(screen.queryByRole("listitem", { name: "ana" })).toBeNull();
  expect(screen.getByText("Removed.")).toBeTruthy();
});

test("a removal that throws brings the member back", async () => {
  share({
    onMemberRemove: vi.fn(async () => {
      throw new Error("offline");
    }),
  });
  fireEvent.click(within(member("ana")).getByRole("button", { name: "Remove" }));
  await act(async () => {
    fireEvent.click(within(member("ana")).getByRole("button", { name: "Remove ana" }));
  });
  expect(member("ana")).toBeTruthy();
});

test("without the share permission, only the members show, read-only", () => {
  share({ canShare: false, locale: "pt" });
  expect(screen.queryByRole("textbox", { name: "Identificador" })).toBeNull();
  expect(screen.getByRole("heading", { name: "Membros" })).toBeTruthy();
  expect(within(member("ana")).queryByRole("checkbox", { name: "Escrever" })).toBeNull();
  expect(within(member("ana")).queryByRole("button", { name: "Remover" })).toBeNull();
});
