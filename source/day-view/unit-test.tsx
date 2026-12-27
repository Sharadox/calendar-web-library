import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { DayView } from "@sharadox/calendar-web-library/day-view";

afterEach(cleanup);

test("one day's hours", () => {
  render(<DayView locale="pt" timeZone="UTC" date="2027-07-07" today="2027-07-08" occurrences={[]} />);
  expect(screen.getAllByTestId("day-heading").map((header) => header.textContent)).toEqual(["quarta7"]);
  expect(screen.getByRole("group", { name: "Quarta-feira, 7 de julho de 2027" })).toBeTruthy();
});
