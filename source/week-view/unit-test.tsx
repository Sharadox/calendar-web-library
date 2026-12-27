import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { WeekView } from "@sharadox/calendar-web-library/week-view";

afterEach(cleanup);

test("the week of the date, from the chosen weekday", () => {
  render(<WeekView locale="en" timeZone="UTC" date="2027-07-07" today="2027-07-07" occurrences={[]} />);
  const headers = screen.getAllByTestId("day-heading").map((header) => header.textContent);
  expect(headers).toEqual(["Mon5", "Tue6", "Wed7", "Thu8", "Fri9", "Sat10", "Sun11"]);
  cleanup();
  render(<WeekView locale="en" timeZone="UTC" date="2027-07-07" today="2027-07-07" weekStart={0} occurrences={[]} />);
  expect(screen.getAllByTestId("day-heading")[0]!.textContent).toBe("Sun4");
});
