import { expect, test } from "vitest";
import { resolveTimeZone, WINDOWS_TIME_ZONES } from "@sharadox/calendar-web-library/time-zone-resolve";

test("takes IANA zones as they are, Windows zone names through the map, and paths by their end", () => {
  expect(resolveTimeZone("Europe/Lisbon")).toBe("Europe/Lisbon");
  expect(resolveTimeZone("GMT Standard Time")).toBe("Europe/London");
  expect(resolveTimeZone("W. Europe Standard Time")).toBe("Europe/Berlin");
  expect(resolveTimeZone("/freeassociation.sourceforge.net/Tzfile/Europe/Lisbon")).toBe("Europe/Lisbon");
  expect(resolveTimeZone('"Europe/Lisbon"')).toBe("Europe/Lisbon");
});

test("answers null for a zone it can't place", () => {
  expect(resolveTimeZone("Customized Time Zone")).toBeNull();
  expect(resolveTimeZone("")).toBeNull();
});

test("maps only to zones the runtime knows", () => {
  for (const zone of Object.values(WINDOWS_TIME_ZONES)) expect(resolveTimeZone(zone)).toBe(zone);
});
