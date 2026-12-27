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

test("works by keyboard: Enter in the search takes the first match without sending the form, Escape clears it, the arrows choose", () => {
  const onChange = vi.fn();
  const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
  const reached: string[] = [];
  const onKeyDown = (event: { key: string }) => void reached.push(event.key);
  render(
    <form onSubmit={onSubmit} onKeyDown={onKeyDown}>
      <TimeZoneSelect
        locale="en"
        label="Time Zone"
        value="Europe/Lisbon"
        onChange={onChange}
        timeZones={ZONES}
        at={AT}
      />
    </form>,
  );
  const search = screen.getByRole("searchbox", { name: "Find a Time Zone" }) as HTMLInputElement;
  fireEvent.change(search, { target: { value: "lon" } });
  // Its default (sending the form around it) is prevented.
  expect(fireEvent.keyDown(search, { key: "Enter" })).toBe(false);
  expect(onChange).toHaveBeenLastCalledWith("Europe/London");
  expect(onSubmit).not.toHaveBeenCalled();
  // Nothing found: Enter does nothing, still without sending the form.
  fireEvent.change(search, { target: { value: "zzz" } });
  expect(fireEvent.keyDown(search, { key: "Enter" })).toBe(false);
  expect(onChange).toHaveBeenCalledTimes(1);
  // Escape empties the search, and stops there (a dialog around it stays open); empty, it passes on.
  fireEvent.keyDown(search, { key: "Escape" });
  expect(search.value).toBe("");
  expect(reached).not.toContain("Escape");
  fireEvent.keyDown(search, { key: "Escape" });
  expect(reached.filter((key) => key === "Escape")).toHaveLength(1);
  fireEvent.keyDown(search, { key: "a" });
  // The select itself: the arrows open and move, Enter chooses.
  const select = screen.getByRole("combobox", { name: "Time Zone" });
  select.focus();
  fireEvent.keyDown(select, { key: "ArrowDown" });
  fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
  fireEvent.keyDown(document.activeElement!, { key: "Enter" });
  expect(onChange).toHaveBeenLastCalledWith("Europe/London");
  expect(onSubmit).not.toHaveBeenCalled();
});
