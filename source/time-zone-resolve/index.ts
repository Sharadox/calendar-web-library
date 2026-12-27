import { isTimeZone } from "@sharadox/calendar-web-library/event-schedule";

/**
 * The Windows time zone names Outlook and Exchange write as TZID, with the IANA zone each stands for (the most common
 * ones; CLDR's mapping).
 *
 * @example
 * WINDOWS_TIME_ZONES["GMT Standard Time"]; // "Europe/London"
 */
export const WINDOWS_TIME_ZONES: Readonly<Record<string, string>> = {
  UTC: "UTC",
  "GMT Standard Time": "Europe/London",
  "Greenwich Standard Time": "Atlantic/Reykjavik",
  "W. Europe Standard Time": "Europe/Berlin",
  "Romance Standard Time": "Europe/Paris",
  "Central Europe Standard Time": "Europe/Budapest",
  "Central European Standard Time": "Europe/Warsaw",
  "E. Europe Standard Time": "Europe/Chisinau",
  "FLE Standard Time": "Europe/Helsinki",
  "GTB Standard Time": "Europe/Bucharest",
  "Russian Standard Time": "Europe/Moscow",
  "Turkey Standard Time": "Europe/Istanbul",
  "Azores Standard Time": "Atlantic/Azores",
  "Cape Verde Standard Time": "Atlantic/Cape_Verde",
  "Morocco Standard Time": "Africa/Casablanca",
  "South Africa Standard Time": "Africa/Johannesburg",
  "Eastern Standard Time": "America/New_York",
  "Central Standard Time": "America/Chicago",
  "Mountain Standard Time": "America/Denver",
  "US Mountain Standard Time": "America/Phoenix",
  "Pacific Standard Time": "America/Los_Angeles",
  "Alaskan Standard Time": "America/Anchorage",
  "Hawaiian Standard Time": "Pacific/Honolulu",
  "Atlantic Standard Time": "America/Halifax",
  "E. South America Standard Time": "America/Sao_Paulo",
  "Argentina Standard Time": "America/Buenos_Aires",
  "Arabian Standard Time": "Asia/Dubai",
  "India Standard Time": "Asia/Calcutta",
  "China Standard Time": "Asia/Shanghai",
  "Singapore Standard Time": "Asia/Singapore",
  "Tokyo Standard Time": "Asia/Tokyo",
  "Korea Standard Time": "Asia/Seoul",
  "AUS Eastern Standard Time": "Australia/Sydney",
  "New Zealand Standard Time": "Pacific/Auckland",
};

/**
 * The IANA time zone an ICS TZID names: an IANA name as it is, a Windows name through `WINDOWS_TIME_ZONES`, a
 * path-like TZID (`/freeassociation.sourceforge.net/Tzfile/Europe/Lisbon`) by its last two parts; null otherwise.
 *
 * @example
 * resolveTimeZone("W. Europe Standard Time"); // "Europe/Berlin"
 */
export function resolveTimeZone(tzid: string): string | null {
  const name = tzid.replaceAll('"', "").trim();
  if (name.includes("/") && isTimeZone(name) && !name.startsWith("/")) return name;
  const windows = WINDOWS_TIME_ZONES[name];
  if (windows) return windows;
  const tail = name.split("/").filter(Boolean).slice(-2).join("/");
  return tail.includes("/") && isTimeZone(tail) ? tail : null;
}
