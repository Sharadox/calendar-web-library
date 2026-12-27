import { expect, test } from "vitest";
import { CALENDAR_COLORS, colorName } from "@sharadox/calendar-web-library/calendar-color";

test("eight colors, each dark enough for white words on it", () => {
  expect(CALENDAR_COLORS.map(({ key }) => key)).toEqual([
    "blue",
    "green",
    "red",
    "orange",
    "purple",
    "teal",
    "pink",
    "gray",
  ]);
  for (const { value } of CALENDAR_COLORS) {
    const [red, green, blue] = [1, 3, 5].map((at) => Number.parseInt(value.slice(at, at + 2), 16) / 255);
    const light = (channel: number) => (channel <= 0.039_28 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
    const luminance = 0.2126 * light(red!) + 0.7152 * light(green!) + 0.0722 * light(blue!);
    // White on it: at least 4.5 to 1.
    expect(1.05 / (luminance + 0.05), value).toBeGreaterThanOrEqual(4.5);
  }
});

test("a color's name, in the reader's language, whatever its case; any other is its own", () => {
  expect(colorName(CALENDAR_COLORS[0]!.value.toUpperCase(), "en")).toBe("Blue");
  expect(colorName(CALENDAR_COLORS[1]!.value, "pt")).toBe("Verde");
  expect(colorName("rgb(1 2 3)", "en")).toBe("Its Own Color");
});
