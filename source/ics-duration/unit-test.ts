import { expect, test } from "vitest";
import { formatIcsDuration, parseIcsDuration } from "@sharadox/calendar-web-library/ics-duration";

test("reads ICS durations into seconds, signed", () => {
  expect(parseIcsDuration("PT15M")).toBe(900);
  expect(parseIcsDuration("-PT15M")).toBe(-900);
  expect(parseIcsDuration("+P1D")).toBe(86_400);
  expect(parseIcsDuration("-P0DT0H30M0S")).toBe(-1_800);
  expect(parseIcsDuration("P2W")).toBe(1_209_600);
  expect(parseIcsDuration("P1DT2H3M4S")).toBe(93_784);
  expect(parseIcsDuration("PT0S")).toBe(0);
});

test("refuses what isn't a duration", () => {
  for (const text of ["", "P", "PT", "15M", "P1Y", "PT1.5H", "P1W2D"]) expect(parseIcsDuration(text)).toBeNull();
});

test("writes seconds as the shortest ICS duration", () => {
  expect(formatIcsDuration(900)).toBe("PT15M");
  expect(formatIcsDuration(-900)).toBe("-PT15M");
  expect(formatIcsDuration(86_400)).toBe("P1D");
  expect(formatIcsDuration(93_784)).toBe("P1DT2H3M4S");
  expect(formatIcsDuration(0)).toBe("PT0S");
  expect(formatIcsDuration(3_600)).toBe("PT1H");
});
