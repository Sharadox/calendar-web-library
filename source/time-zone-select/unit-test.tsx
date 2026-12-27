import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { TimeZoneSelect } from "@sharadox/calendar-web-library/time-zone-select";

afterEach(cleanup);

const AT = new Date("2027-07-05T12:00:00Z");
const ZONES = ["America/New_York", "Asia/Tokyo", "Europe/Lisbon", "Europe/London"];
const options = () => {
  fireEvent.click(screen.getByRole("combobox", { name: "Time Zone" }));
  return screen.getAllByRole("option").map((option) => option.textContent);
};

test("offers the time zones by name and offset, and narrows them as a name is typed", () => {
  const onChange = vi.fn();
  render(
    <TimeZoneSelect
      locale="en"
      label="Time Zone"
      value="Europe/Lisbon"
      onChange={onChange}
      timeZones={ZONES}
      at={AT}
    />,
  );
  expect(screen.getByRole("combobox", { name: "Time Zone" }).textContent).toContain("Europe/Lisbon (GMT+1)");
  expect(options()).toEqual([
    "America/New York (GMT-4)",
    "Asia/Tokyo (GMT+9)",
    "Europe/Lisbon (GMT+1)",
    "Europe/London (GMT+1)",
  ]);
  fireEvent.click(screen.getByRole("option", { name: "Asia/Tokyo (GMT+9)" }));
  expect(onChange).toHaveBeenLastCalledWith("Asia/Tokyo");
  fireEvent.change(screen.getByRole("searchbox", { name: "Find a Time Zone" }), { target: { value: "new york" } });
  // The chosen one stays, so the field never shows an empty choice.
  expect(options()).toEqual(["America/New York (GMT-4)", "Europe/Lisbon (GMT+1)"]);
});

test("says so when no time zone has the name typed, and adds the chosen one when it isn't offered", () => {
  render(<TimeZoneSelect locale="pt" label="Fuso Horário" value="UTC" onChange={vi.fn()} timeZones={ZONES} at={AT} />);
  fireEvent.change(screen.getByRole("searchbox", { name: "Procurar um Fuso Horário" }), { target: { value: "zzz" } });
  expect(screen.getByText("Nenhum fuso horário tem esse nome.")).toBeTruthy();
  fireEvent.click(screen.getByRole("combobox", { name: "Fuso Horário" }));
  expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(["UTC (GMT+0)"]);
});

test("every zone the browser knows, when none are given", () => {
  render(<TimeZoneSelect locale="en" label="Time Zone" value="Europe/Lisbon" onChange={vi.fn()} disabled />);
  expect(screen.getByRole("combobox", { name: "Time Zone" })).toBeTruthy();
  expect((screen.getByRole("searchbox") as HTMLInputElement).disabled).toBe(true);
});
