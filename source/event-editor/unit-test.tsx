import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { ToastProvider } from "@sharadox/interface-web-library/toast";
import { EventEditor } from "@sharadox/calendar-web-library/event-editor";
import type { EventDraft, EventEditorProperties } from "@sharadox/calendar-web-library/event-editor/type";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});
afterEach(cleanup);

// Wednesday, July 7, 2027, 9:00 to 10:00 in Lisbon (summer: UTC+1).
const DRAFT: EventDraft = {
  title: "Dentist",
  place: "",
  notes: "",
  guests: [],
  allDay: false,
  start: "2027-07-07T08:00:00.000Z",
  end: "2027-07-07T09:00:00.000Z",
  timeZone: "Europe/Lisbon",
  rule: null,
  reminders: [],
  folderId: "personal",
};
const CALENDARS = [
  { id: "personal", name: "Personal", color: "#1565c0" },
  { id: "work", name: "Work", color: "#c0392b" },
];

const editor = (overrides: Partial<EventEditorProperties> = {}) => {
  const properties: EventEditorProperties = {
    open: true,
    locale: "en",
    event: DRAFT,
    existing: false,
    calendars: CALENDARS,
    timeZones: ["Asia/Tokyo", "Europe/Lisbon"],
    today: "2027-07-01",
    onSave: vi.fn(async () => true),
    onDelete: vi.fn(async () => true),
    onClose: vi.fn(),
    ...overrides,
  };
  const view = render(
    <ToastProvider label="Notifications" dismissLabel="Dismiss">
      <EventEditor {...properties} />
    </ToastProvider>,
  );
  return { ...properties, view };
};
const dialog = () => screen.getByRole("dialog");
const field = (name: string) => within(dialog()).getByLabelText(name) as HTMLInputElement;
const choose = (combobox: string, option: string | RegExp) => {
  fireEvent.click(within(dialog()).getByRole("combobox", { name: combobox }));
  fireEvent.click(within(dialog()).getByRole("option", { name: option }));
};
const save = async () => {
  await act(async () => {
    fireEvent.click(within(dialog()).getByRole("button", { name: "Save" }));
  });
};

test("creates an event from its first values, with what was typed", async () => {
  const { onSave, onClose } = editor();
  expect(within(dialog()).getByRole("heading", { name: "Create Event" })).toBeTruthy();
  expect(within(dialog()).queryByRole("button", { name: "Delete" })).toBeNull();
  expect(field("Title").value).toBe("Dentist");
  fireEvent.change(field("Title"), { target: { value: "Dentist Visit" } });
  fireEvent.change(field("Place"), { target: { value: "Rua Direita 1" } });
  fireEvent.change(field("Notes"), { target: { value: "Bring the card." } });
  choose("Calendar", "Work");
  choose("Time Zone", /Asia\/Tokyo/);
  await save();
  // The wall clock stays 9:00 to 10:00, now in Tokyo.
  expect(onSave).toHaveBeenCalledWith(
    {
      ...DRAFT,
      title: "Dentist Visit",
      place: "Rua Direita 1",
      notes: "Bring the card.",
      folderId: "work",
      timeZone: "Asia/Tokyo",
      start: "2027-07-07T00:00:00.000Z",
      end: "2027-07-07T01:00:00.000Z",
    },
    null,
  );
  expect(onClose).toHaveBeenCalled();
  expect(screen.getByText("Saved.")).toBeTruthy();
});

test("marks every field with its encryption badge: encrypted content, readable times with their reason", () => {
  editor();
  const badges = [...dialog().querySelectorAll("[data-encryption]")];
  expect(badges.map((badge) => badge.getAttribute("data-encryption"))).toEqual([
    "end-to-end",
    "end-to-end",
    "end-to-end",
    "end-to-end",
    "none",
    "none",
    "none",
    "none",
    "none",
    "none",
    "none",
  ]);
  // Each badge sits in its field's box: Title's first, named by its words, its reason in its tip.
  expect(badges[0]!.closest("[data-field]")!.getAttribute("data-field")).toBe("title");
  expect(within(badges[0] as HTMLElement).getByRole("button", { name: "End-to-End Encrypted" })).toBeTruthy();
  expect(within(badges[4] as HTMLElement).getByRole("button", { name: "Not Encrypted" })).toBeTruthy();
  expect(badges[4]!.textContent).toContain("Event times stay readable so we can send your reminders.");
  expect(badges[10]!.textContent).toContain(
    "The server knows which calendar an event is in, never the calendar's name.",
  );
});

test("the Reminders field has its own Not Encrypted reason, in both languages; the other times keep theirs", () => {
  const { view } = editor();
  const reminders = () => dialog().querySelector('[data-field="reminders"] [data-encryption]')!;
  const times = () => [...dialog().querySelectorAll('[data-encryption="none"]')].slice(0, 5);
  expect(reminders().getAttribute("data-encryption")).toBe("none");
  expect(within(reminders() as HTMLElement).getByRole("button", { name: "Not Encrypted" })).toBeTruthy();
  expect(reminders().textContent).toContain("Reminder emails show only the time, never the event.");
  expect(reminders().textContent).not.toContain("Event times stay readable");
  for (const badge of times()) {
    expect(badge.closest("[data-field]")!.getAttribute("data-field")).not.toBe("reminders");
    expect(badge.textContent).toContain("Event times stay readable so we can send your reminders.");
  }
  view.unmount();
  editor({ locale: "pt" });
  expect(reminders().textContent).toContain("Os emails de lembrete mostram só a hora, nunca o evento.");
});

test("the badges take the caller's words", () => {
  editor({
    encryptionWords: {
      endToEnd: "Sealed",
      endToEndTip: "Only you.",
      server: "Server",
      serverTip: "On the server.",
      none: "Open",
    },
  });
  expect(within(dialog()).getAllByRole("button", { name: "Sealed" })).toHaveLength(4);
  expect(within(dialog()).getAllByRole("button", { name: "Open" })).toHaveLength(7);
});

test("an end before the start is refused as soon as it is chosen, and nothing is saved", async () => {
  const { onSave } = editor();
  expect(within(dialog()).queryByRole("alert")).toBeNull();
  choose("End Time", /^08:00 AM/);
  expect(within(dialog()).getByText("The end must come after the start.")).toBeTruthy();
  await save();
  expect(onSave).not.toHaveBeenCalled();
  choose("End Time", /^11:30 AM/);
  expect(within(dialog()).queryByText("The end must come after the start.")).toBeNull();
  // A missing date or time is asked for.
  fireEvent.change(within(dialog()).getByRole("textbox", { name: "Starts" }), { target: { value: "" } });
  await save();
  expect(within(dialog()).getByText("Choose a date and a time.")).toBeTruthy();
  expect(onSave).not.toHaveBeenCalled();
});

test("All Day turns the times into dates, the last one included, and back", async () => {
  const { onSave } = editor();
  fireEvent.click(within(dialog()).getByRole("checkbox", { name: "All Day" }));
  expect(within(dialog()).queryByRole("combobox", { name: "Start Time" })).toBeNull();
  fireEvent.change(within(dialog()).getByRole("textbox", { name: "Starts" }), { target: { value: "07/08/2027" } });
  fireEvent.change(within(dialog()).getByRole("textbox", { name: "Starts" }), { target: { value: "07/07/2027" } });
  fireEvent.change(within(dialog()).getByRole("textbox", { name: "Ends" }), { target: { value: "07/09/2027" } });
  await save();
  expect(onSave).toHaveBeenLastCalledWith(
    expect.objectContaining({ allDay: true, start: "2027-07-07", end: "2027-07-10" }),
    null,
  );
  fireEvent.change(within(dialog()).getByRole("textbox", { name: "Ends" }), { target: { value: "07/06/2027" } });
  expect(within(dialog()).getByText("The end must come after the start.")).toBeTruthy();
  fireEvent.change(within(dialog()).getByRole("textbox", { name: "Ends" }), { target: { value: "" } });
  await save();
  expect(within(dialog()).getByText("Choose a date and a time.")).toBeTruthy();
  fireEvent.click(within(dialog()).getByRole("checkbox", { name: "All Day" }));
  expect(within(dialog()).getByRole("combobox", { name: "Start Time" }).textContent).toContain("09:00");
});

test("times cleared before All Day come back as 9:00 to 10:00", () => {
  editor();
  choose("Start Time", /^09:00 AM/);
  fireEvent.change(within(dialog()).getByRole("textbox", { name: "Starts" }), { target: { value: "" } });
  fireEvent.change(within(dialog()).getByRole("textbox", { name: "Ends" }), { target: { value: "" } });
  fireEvent.click(within(dialog()).getByRole("checkbox", { name: "All Day" }));
  fireEvent.change(within(dialog()).getByRole("textbox", { name: "Starts" }), { target: { value: "07/07/2027" } });
  fireEvent.change(within(dialog()).getByRole("textbox", { name: "Ends" }), { target: { value: "07/07/2027" } });
  fireEvent.click(within(dialog()).getByRole("checkbox", { name: "All Day" }));
  expect(within(dialog()).getByRole("combobox", { name: "Start Time" }).textContent).toContain("09:00");
  expect(within(dialog()).getByRole("combobox", { name: "End Time" }).textContent).toContain("10:00");
});

test("an all-day event opens as dates, and goes back to the hours from 9:00", async () => {
  const { onSave } = editor({
    event: { ...DRAFT, allDay: true, start: "2027-07-07", end: "2027-07-09" },
    existing: true,
  });
  expect(within(dialog()).getByRole("heading", { name: "Edit Event" })).toBeTruthy();
  expect((within(dialog()).getByRole("textbox", { name: "Ends" }) as HTMLInputElement).value).toBe("07/08/2027");
  fireEvent.click(within(dialog()).getByRole("checkbox", { name: "All Day" }));
  await save();
  expect(onSave).toHaveBeenLastCalledWith(
    expect.objectContaining({ allDay: false, start: "2027-07-07T08:00:00.000Z", end: "2027-07-08T09:00:00.000Z" }),
    null,
  );
});

test("Repeat offers its presets, named after the start, and makes their rules", async () => {
  const { onSave } = editor();
  fireEvent.click(within(dialog()).getByRole("combobox", { name: "Repeat" }));
  expect(
    within(dialog())
      .getAllByRole("option")
      .map((option) => option.textContent),
  ).toEqual([
    "Does Not Repeat",
    "Daily",
    "Weekly on Wednesday",
    "Monthly on Day 7",
    "Yearly on July 7",
    "Every Weekday (Monday to Friday)",
    "Custom",
  ]);
  fireEvent.click(within(dialog()).getByRole("option", { name: "Weekly on Wednesday" }));
  await save();
  expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ rule: "FREQ=WEEKLY;BYDAY=WE" }), null);
});

test("Custom repeats every few days, weeks, months or years, weekly on the days chosen", async () => {
  const { onSave } = editor();
  choose("Repeat", "Custom");
  const interval = within(dialog()).getByRole("spinbutton", { name: "Repeat Every" });
  fireEvent.change(interval, { target: { value: "2" } });
  expect(within(dialog()).getByRole("checkbox", { name: "Wednesday" })).toHaveProperty("checked", true);
  fireEvent.click(within(dialog()).getByRole("checkbox", { name: "Friday" }));
  await save();
  expect(onSave).toHaveBeenLastCalledWith(
    expect.objectContaining({ rule: "FREQ=WEEKLY;INTERVAL=2;BYDAY=WE,FR" }),
    null,
  );
  fireEvent.click(within(dialog()).getByRole("checkbox", { name: "Wednesday" }));
  fireEvent.click(within(dialog()).getByRole("checkbox", { name: "Friday" }));
  expect(within(dialog()).getByText("Choose at least one day.")).toBeTruthy();
  await save();
  expect(onSave).toHaveBeenCalledTimes(1);
  fireEvent.change(interval, { target: { value: "" } });
  fireEvent.blur(interval);
  fireEvent.change(within(dialog()).getByRole("spinbutton", { name: "Repeat Every" }), { target: { value: "2" } });
  choose("Unit", "Months");
  expect(within(dialog()).queryByRole("checkbox", { name: "Friday" })).toBeNull();
  await save();
  expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ rule: "FREQ=MONTHLY;INTERVAL=2" }), null);
});

test("a rule the field can't show is kept as it was imported", async () => {
  const { onSave } = editor({ event: { ...DRAFT, rule: "FREQ=DAILY;COUNT=5" }, locale: "pt" });
  expect(within(dialog()).getByRole("combobox", { name: "Repetir" }).textContent).toContain("Como Foi Importado");
  fireEvent.click(within(dialog()).getByRole("combobox", { name: "Repetir" }));
  expect(within(dialog()).getByRole("option", { name: "Semanalmente à quarta-feira" })).toBeTruthy();
  fireEvent.click(within(dialog()).getByRole("option", { name: "Como Foi Importado" }));
  await act(async () => {
    fireEvent.click(within(dialog()).getByRole("button", { name: "Guardar" }));
  });
  expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ rule: "FREQ=DAILY;COUNT=5" }), null);
});

test("reminders are added, changed and removed, as seconds before the start", async () => {
  const { onSave } = editor({ event: { ...DRAFT, reminders: [5400] } });
  expect(within(dialog()).getByRole("combobox", { name: "Reminder 1" }).textContent).toContain("90 Minutes Before");
  fireEvent.click(within(dialog()).getByRole("button", { name: "Add Reminder" }));
  expect(within(dialog()).getByRole("combobox", { name: "Reminder 2" }).textContent).toContain("10 Minutes Before");
  fireEvent.click(within(dialog()).getByRole("button", { name: "Add Reminder" }));
  expect(within(dialog()).getByRole("combobox", { name: "Reminder 3" }).textContent).toContain("At the Start");
  choose("Reminder 3", "1 Day Before");
  fireEvent.click(within(dialog()).getByRole("combobox", { name: "Reminder 1" }));
  expect(
    within(dialog())
      .getAllByRole("option")
      .map((option) => option.textContent),
  ).toEqual([
    "At the Start",
    "5 Minutes Before",
    "10 Minutes Before",
    "15 Minutes Before",
    "30 Minutes Before",
    "1 Hour Before",
    "90 Minutes Before",
    "2 Hours Before",
    "1 Day Before",
    "2 Days Before",
    "1 Week Before",
  ]);
  fireEvent.click(within(dialog()).getByRole("option", { name: "1 Week Before" }));
  fireEvent.click(within(dialog()).getAllByRole("button", { name: "Remove Reminder" })[1]!);
  await save();
  expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ reminders: [604800, 86400] }), null);
});

test("reminders read as minutes, hours, days or weeks, and the list says when there are none", () => {
  editor({ event: { ...DRAFT, reminders: [1209600, 259200, 10800] } });
  expect(within(dialog()).getByRole("combobox", { name: "Reminder 1" }).textContent).toContain("2 Weeks Before");
  expect(within(dialog()).getByRole("combobox", { name: "Reminder 2" }).textContent).toContain("3 Days Before");
  expect(within(dialog()).getByRole("combobox", { name: "Reminder 3" }).textContent).toContain("3 Hours Before");
  for (let index = 0; index < 3; index += 1)
    fireEvent.click(within(dialog()).getAllByRole("button", { name: "Remove Reminder" })[0]!);
  expect(within(dialog()).getByText("No reminders.")).toBeTruthy();
  // Each Add takes the next offset not used yet; with every one taken, a week more than the longest.
  for (let index = 0; index < 10; index += 1)
    fireEvent.click(within(dialog()).getByRole("button", { name: "Add Reminder" }));
  expect(within(dialog()).getByRole("combobox", { name: "Reminder 10" }).textContent).toContain("1 Week Before");
  fireEvent.click(within(dialog()).getByRole("button", { name: "Add Reminder" }));
  expect(within(dialog()).getByRole("combobox", { name: "Reminder 11" }).textContent).toContain("2 Weeks Before");
});

test("guests are added by email, checked as typed, and removed", async () => {
  const { onSave } = editor({ event: { ...DRAFT, guests: [{ name: "Ana", email: "ana@example.com" }] } });
  expect(within(dialog()).getByText("Ana")).toBeTruthy();
  const email = within(dialog()).getByRole("textbox", { name: "Guest's Email" });
  fireEvent.change(email, { target: { value: "not an email" } });
  fireEvent.click(within(dialog()).getByRole("button", { name: "Add Guest" }));
  expect(within(dialog()).getByText("Write an email address, like name@example.com.")).toBeTruthy();
  fireEvent.change(email, { target: { value: " ANA@example.com " } });
  fireEvent.keyDown(email, { key: "Enter" });
  expect(within(dialog()).getByText("That guest is already on the list.")).toBeTruthy();
  fireEvent.change(email, { target: { value: "rui@example.com" } });
  expect(within(dialog()).queryByText("That guest is already on the list.")).toBeNull();
  fireEvent.keyDown(email, { key: "a" });
  fireEvent.keyDown(email, { key: "Enter" });
  expect((email as HTMLInputElement).value).toBe("");
  // An empty field adds nothing.
  fireEvent.click(within(dialog()).getByRole("button", { name: "Add Guest" }));
  fireEvent.click(within(dialog()).getByRole("button", { name: "Remove Ana" }));
  await save();
  expect(onSave).toHaveBeenLastCalledWith(
    expect.objectContaining({ guests: [{ name: "", email: "rui@example.com" }] }),
    null,
  );
});

test("a refused or failed save keeps the editor open and says so", async () => {
  const onSave = vi.fn(async () => false);
  const { onClose } = editor({ onSave });
  await save();
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByText("That didn't work. Please try again.")).toBeTruthy();
  onSave.mockRejectedValueOnce(new Error("offline"));
  await save();
  expect(onSave).toHaveBeenCalledTimes(2);
  expect(onClose).not.toHaveBeenCalled();
  // The account system's refusal, thrown by the site's change: its own words.
  onSave.mockRejectedValueOnce(Object.assign(new Error("refused"), { refusal: "prohibition" }));
  await save();
  expect(screen.getByText("Your account is banned, so it can only read.")).toBeTruthy();
});

test("Cancel closes without saving", () => {
  const { onClose, onSave } = editor();
  fireEvent.click(within(dialog()).getByRole("button", { name: "Cancel" }));
  expect(onClose).toHaveBeenCalled();
  expect(onSave).not.toHaveBeenCalled();
});

test("a repeating event asks This Event or All Events before saving and before deleting", async () => {
  const { onSave, onDelete, onClose } = editor({
    existing: true,
    recurring: true,
    event: { ...DRAFT, rule: "FREQ=DAILY" },
  });
  await save();
  expect(within(dialog()).getByRole("heading", { name: "Save a Repeating Event" })).toBeTruthy();
  expect(onSave).not.toHaveBeenCalled();
  // Cancel goes back to the form as it was.
  fireEvent.click(within(dialog()).getByRole("button", { name: "Cancel" }));
  expect(field("Title").value).toBe("Dentist");
  await save();
  await act(async () => {
    fireEvent.click(within(dialog()).getByRole("button", { name: "All Events" }));
  });
  expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ rule: "FREQ=DAILY" }), "all");
  expect(onClose).toHaveBeenCalledTimes(1);
  fireEvent.click(within(dialog()).getByRole("button", { name: "Delete" }));
  expect(within(dialog()).getByRole("heading", { name: "Delete a Repeating Event" })).toBeTruthy();
  await act(async () => {
    fireEvent.click(within(dialog()).getByRole("button", { name: "This Event" }));
  });
  expect(onDelete).toHaveBeenLastCalledWith("this");
  expect(screen.getByText("Deleted.")).toBeTruthy();
  expect(onClose).toHaveBeenCalledTimes(2);
});

test("deleting an event that doesn't repeat needs no choice; a failed delete says so", async () => {
  const onDelete = vi.fn(async () => false);
  const { onClose } = editor({ existing: true, onDelete });
  await act(async () => {
    fireEvent.click(within(dialog()).getByRole("button", { name: "Delete" }));
  });
  expect(onDelete).toHaveBeenLastCalledWith(null);
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByText("That didn't work. Please try again.")).toBeTruthy();
  onDelete.mockRejectedValueOnce(new Error("offline"));
  await act(async () => {
    fireEvent.click(within(dialog()).getByRole("button", { name: "Delete" }));
  });
  expect(onClose).not.toHaveBeenCalled();
});

test("opening again starts from the event given", async () => {
  const { view, onClose } = editor();
  fireEvent.change(field("Title"), { target: { value: "Changed" } });
  const again = (open: boolean, title: string) => (
    <ToastProvider label="Notifications" dismissLabel="Dismiss">
      <EventEditor
        open={open}
        locale="en"
        event={{ ...DRAFT, title }}
        existing={false}
        calendars={CALENDARS}
        onSave={vi.fn(async () => true)}
        onClose={onClose}
      />
    </ToastProvider>
  );
  view.rerender(again(false, "Lunch"));
  view.rerender(again(true, "Lunch"));
  await waitFor(() => expect(field("Title").value).toBe("Lunch"));
});

test("read-only (its calendar waits for a new key): the notice shows above the event, which can't be changed, saved or deleted", async () => {
  const { onSave, onDelete, onClose } = editor({
    existing: true,
    readOnly: true,
    notice: <p>Waiting for a New Key</p>,
  });
  expect(within(dialog()).getByText("Waiting for a New Key")).toBeTruthy();
  expect(field("Title").value).toBe("Dentist");
  // Every field sits in a disabled fieldset (the browser disables them all; happy-dom doesn't say so).
  expect(field("Title").closest("fieldset[disabled]")).toBeTruthy();
  const saveButton = within(dialog()).getByRole("button", { name: "Save" }) as HTMLButtonElement;
  const deleteButton = within(dialog()).getByRole("button", { name: "Delete" }) as HTMLButtonElement;
  expect(saveButton.disabled).toBe(true);
  expect(deleteButton.disabled).toBe(true);
  // Even submitted by other means, nothing is sent.
  await act(async () => {
    fireEvent.submit(saveButton.closest("form")!);
  });
  expect(onSave).not.toHaveBeenCalled();
  expect(onDelete).not.toHaveBeenCalled();
  // Reading stays: Cancel closes it.
  fireEvent.click(within(dialog()).getByRole("button", { name: "Cancel" }));
  expect(onClose).toHaveBeenCalled();
});

test("renderReminder shows its content under each reminder row, with that reminder's offset and place", () => {
  const renderReminder = vi.fn((offsetSeconds: number, index: number) => (
    <p data-testid={`slot-${index}`}>{`Channels for ${offsetSeconds} at ${index}`}</p>
  ));
  editor({ event: { ...DRAFT, reminders: [5400, 600] }, renderReminder });
  const first = within(dialog()).getByTestId("slot-0");
  expect(first.textContent).toBe("Channels for 5400 at 0");
  expect(within(dialog()).getByTestId("slot-1").textContent).toBe("Channels for 600 at 1");
  // Under its own row: the row's select comes before it, in the same reminder.
  const row = first.closest("[data-reminder]")!;
  expect(row.getAttribute("data-reminder")).toBe("0");
  expect(within(row as HTMLElement).getByRole("combobox", { name: "Reminder 1" })).toBeTruthy();
  expect(
    within(row as HTMLElement)
      .getByRole("combobox", { name: "Reminder 1" })
      .compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  // A changed or new reminder is rendered again with its own offset.
  choose("Reminder 2", "1 Day Before");
  expect(within(dialog()).getByTestId("slot-1").textContent).toBe("Channels for 86400 at 1");
  fireEvent.click(within(dialog()).getByRole("button", { name: "Add Reminder" }));
  expect(within(dialog()).getByTestId("slot-2")).toBeTruthy();
});

test("without renderReminder, a reminder row holds only its select and Remove", () => {
  editor({ event: { ...DRAFT, reminders: [5400] } });
  const row = dialog().querySelector('[data-reminder="0"]')!;
  expect(row.querySelectorAll("p")).toHaveLength(0);
});
