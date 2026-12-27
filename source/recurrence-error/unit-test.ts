import { expect, test } from "vitest";
import { RecurrenceError } from "@sharadox/calendar-web-library/recurrence-error";

test("is an Error with its own name", () => {
  const error = new RecurrenceError("FREQ=HOURLY isn't supported");
  expect(error).toBeInstanceOf(Error);
  expect(error.name).toBe("RecurrenceError");
  expect(error.message).toBe("FREQ=HOURLY isn't supported");
});
