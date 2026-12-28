import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { FolderApiError } from "@sharadox/end-to-end-encryption-web-library/folder-api-error";
import { ToastProvider } from "@sharadox/interface-web-library/toast";
import { CalendarRotationNotice } from "@sharadox/calendar-web-library/calendar-rotation-notice";
import type { CalendarRotationNoticeProperties } from "@sharadox/calendar-web-library/calendar-rotation-notice/type";

afterEach(cleanup);

const notice = (overrides: Partial<CalendarRotationNoticeProperties> = {}) =>
  render(
    <ToastProvider label="Notifications" dismissLabel="Dismiss">
      <CalendarRotationNotice
        locale="en"
        calendar={{ name: "Family", color: "#2e7d32" }}
        onRenew={vi.fn(async () => undefined)}
        {...overrides}
      />
    </ToastProvider>,
  );

/** A promise and the means to settle it, so the pending state can be seen. */
function deferred() {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<void>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

test("a member who shares sees Someone Left This Folder and Renew Key, a spinner while it runs, then Key renewed", async () => {
  const running = deferred();
  const onRenew = vi.fn(() => running.promise);
  notice({ onRenew });
  expect(screen.getByRole("heading", { name: "Someone Left This Folder" })).toBeTruthy();
  expect(screen.getByText("Give it a new key so they can't read anything added next.")).toBeTruthy();
  expect(screen.getByText("Family")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Renew Key" }));
  expect(onRenew).toHaveBeenCalledTimes(1);
  const button = screen.getByRole("button", { name: "Renewing…" });
  expect(button.getAttribute("aria-busy")).toBe("true");
  // One loader: a second press while it runs does nothing.
  fireEvent.click(button);
  expect(onRenew).toHaveBeenCalledTimes(1);
  await act(async () => running.resolve());
  expect(screen.getByText("Key renewed.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Renew Key" }).getAttribute("aria-busy")).not.toBe("true");
});

test("a refused renewal says why, in the reader's language, and Renew Key can be pressed again", async () => {
  const onRenew = vi.fn(async () => {
    throw Object.assign(new FolderApiError(403, "forbidden"), { refusal: "prohibition" });
  });
  notice({ locale: "pt", onRenew });
  expect(screen.getByRole("heading", { name: "Alguém Saiu Desta Pasta" })).toBeTruthy();
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Renovar Chave" })));
  expect(screen.getByText("A sua conta está banida, por isso só pode ler.")).toBeTruthy();
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Renovar Chave" })));
  expect(onRenew).toHaveBeenCalledTimes(2);
});

test("a member who can't share sees Waiting for a New Key, with no button", () => {
  notice({ onRenew: undefined, className: "mine" });
  expect(screen.getByRole("heading", { name: "Waiting for a New Key" })).toBeTruthy();
  expect(
    screen.getByText(
      "Someone left this folder. You can read it, and you can add to it again once a member who shares it renews its key.",
    ),
  ).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
  expect(document.querySelector(".mine")).toBeTruthy();
});
