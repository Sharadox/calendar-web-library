import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { FingerprintText } from "@sharadox/calendar-web-library/fingerprint-text";

afterEach(cleanup);

test("shows the fingerprint's 8 groups of 4 to compare, with a copy button", () => {
  render(
    <FingerprintText locale="en" label="Fingerprint of ana" fingerprint="3F2A 91C0 0B1D 77E4 A0A0 1234 BEEF 0042" />,
  );
  const group = screen.getByRole("group", { name: "Fingerprint of ana" });
  expect(
    within(group)
      .getAllByTestId("fingerprint-group")
      .map((part) => part.textContent),
  ).toEqual(["3F2A", "91C0", "0B1D", "77E4", "A0A0", "1234", "BEEF", "0042"]);
  expect(within(group).getByRole("button", { name: "Copy" })).toBeTruthy();
});
