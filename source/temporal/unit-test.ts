import { expect, test } from "vitest";
import { Temporal as Polyfill } from "temporal-polyfill";
import { chooseTemporal, Temporal } from "@sharadox/calendar-web-library/temporal";

test("uses the platform's own Temporal where there is one, the polyfill otherwise", () => {
  const native = { Now: {} } as unknown as typeof Polyfill;
  expect(chooseTemporal({ Temporal: native })).toBe(native);
  expect(chooseTemporal({})).toBe(Polyfill);
  expect(Temporal.PlainDate.from("2027-01-04").dayOfWeek).toBe(1);
});
