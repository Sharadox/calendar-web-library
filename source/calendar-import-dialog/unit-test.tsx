import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { ToastProvider } from "@sharadox/interface-web-library/toast";
import { CalendarImportDialog } from "@sharadox/calendar-web-library/calendar-import-dialog";
import type { CalendarImportDialogProperties } from "@sharadox/calendar-web-library/calendar-import-dialog/type";
import { ICS_SKIP_REASONS } from "@sharadox/calendar-web-library/ics-parse";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});
afterEach(cleanup);

const CALENDARS = [
  { id: "personal", name: "Personal" },
  { id: "work", name: "Work" },
];
const importer = (overrides: Partial<CalendarImportDialogProperties> = {}) => {
  const properties: CalendarImportDialogProperties = {
    open: true,
    locale: "en",
    calendars: CALENDARS,
    onImport: vi.fn(async () => ({
      imported: 12,
      skipped: [{ reason: "unterminated" as const, line: 40 }],
    })),
    onClose: vi.fn(),
    ...overrides,
  };
  const view = render(
    <ToastProvider label="Notifications" dismissLabel="Dismiss">
      <CalendarImportDialog {...properties} />
    </ToastProvider>,
  );
  return { ...properties, view };
};
const pick = (name: string) =>
  fireEvent.change(screen.getByLabelText("Calendar File (.ics)"), {
    target: { files: [new File(["BEGIN:VCALENDAR"], name, { type: "text/calendar" })] },
  });
const importNow = async (name = "Import") => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};

test("imports a chosen .ics file into the calendar picked, then sums up what was imported and skipped", async () => {
  const { onImport, onClose } = importer();
  expect(screen.getByRole("heading", { name: "Import Events" })).toBeTruthy();
  expect(screen.getByText("No file chosen.")).toBeTruthy();
  const click = vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(() => {});
  fireEvent.click(screen.getByRole("button", { name: "Choose a File" }));
  expect(click).toHaveBeenCalled();
  click.mockRestore();
  pick("google.ICS");
  expect(screen.getByText("google.ICS")).toBeTruthy();
  fireEvent.click(screen.getByRole("combobox", { name: "Into Calendar" }));
  fireEvent.click(screen.getByRole("option", { name: "Work" }));
  await importNow();
  expect(onImport).toHaveBeenCalledWith(expect.objectContaining({ name: "google.ICS" }), "work");
  expect(screen.getByRole("heading", { name: "Import Summary" })).toBeTruthy();
  expect(screen.getAllByText("12 events imported.").length).toBeGreaterThan(0);
  expect(screen.getByText("1 event skipped:")).toBeTruthy();
  expect(screen.getByText("Line 40: It never ends (its END:VEVENT is missing).")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(onClose).toHaveBeenCalled();
});

test("a file that isn't a calendar's is refused at once, and Import asks for one", async () => {
  const { onImport } = importer();
  await importNow();
  expect(screen.getByText("Choose a calendar file ending in .ics.")).toBeTruthy();
  pick("photo.png");
  expect(screen.getByText("Choose a calendar file ending in .ics.")).toBeTruthy();
  await importNow();
  expect(onImport).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Calendar File (.ics)"), { target: { files: [] } });
  expect(screen.getByText("No file chosen.")).toBeTruthy();
});

test("known reasons are translated; a failed import stays and says so", async () => {
  const onImport = vi.fn(async () => null);
  importer({ onImport, locale: "pt", defaultCalendarId: "work" });
  fireEvent.change(screen.getByLabelText("Ficheiro de Calendário (.ics)"), {
    target: { files: [new File([""], "proton.ics")] },
  });
  await importNow("Importar");
  expect(onImport).toHaveBeenCalledWith(expect.anything(), "work");
  expect(screen.getByText("Não resultou. Tente novamente.")).toBeTruthy();
  onImport.mockRejectedValueOnce(new Error("offline"));
  await importNow("Importar");
  onImport.mockResolvedValueOnce({ imported: 1, skipped: [{ reason: "duplicate", line: 3 }] } as never);
  await importNow("Importar");
  expect(screen.getAllByText("1 evento importado.").length).toBeGreaterThan(0);
  expect(screen.getByText("Linha 3: Outro evento já tem o mesmo UID.")).toBeTruthy();
});

test("every reason an import gives is translated in English and Portuguese, never shown raw", async () => {
  const shown: Record<string, string[]> = {};
  for (const locale of ["en", "pt"] as const) {
    const skipped = ICS_SKIP_REASONS.map((reason, index) => ({ reason, line: index + 1 }));
    importer({ locale, onImport: vi.fn(async () => ({ imported: 0, skipped })) });
    fireEvent.change(screen.getAllByLabelText(/\(\.ics\)/)[0]!, {
      target: { files: [new File([""], "calendar.ics")] },
    });
    await importNow(locale === "en" ? "Import" : "Importar");
    shown[locale] = screen.getAllByRole("listitem").map((item) => item.textContent!.replace(/^[^:]+: /, ""));
    cleanup();
  }
  for (const texts of [shown.en!, shown.pt!]) {
    expect(texts).toHaveLength(ICS_SKIP_REASONS.length);
    for (const [index, text] of texts.entries()) {
      expect(text).not.toBe(ICS_SKIP_REASONS[index]);
      expect(text).toMatch(/^\p{Lu}.*\.$/u);
    }
    expect(new Set(texts).size).toBe(texts.length);
  }
  expect(shown.en).not.toEqual(shown.pt);
});

test("nothing skipped says nothing about skipping; opening again starts over", async () => {
  const { view, onClose } = importer({ onImport: vi.fn(async () => ({ imported: 0, skipped: [] })) });
  pick("empty.ics");
  await importNow();
  expect(screen.queryByText(/skipped/)).toBeNull();
  const again = (open: boolean) => (
    <ToastProvider label="Notifications" dismissLabel="Dismiss">
      <CalendarImportDialog open={open} locale="en" calendars={CALENDARS} onImport={vi.fn()} onClose={onClose} />
    </ToastProvider>
  );
  view.rerender(again(false));
  view.rerender(again(true));
  expect(screen.getByRole("button", { name: "Import" })).toBeTruthy();
});
