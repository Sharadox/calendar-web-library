/**
 * Reads an ICS duration (`PT15M`, `-P1D`, `P2W`, `-P0DT0H30M0S`) as signed seconds, or null when it isn't one.
 *
 * @example
 * parseIcsDuration("-PT15M"); // -900
 */
export function parseIcsDuration(text: string): number | null {
  const match = /^([+-])?P(?:(\d+)W|(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?)$/.exec(text);
  if (!match || text.endsWith("P") || text.endsWith("T")) return null;
  const [, sign, weeks, days, hours, minutes, seconds] = match;
  const total =
    Number(weeks ?? 0) * 604_800 +
    Number(days ?? 0) * 86_400 +
    Number(hours ?? 0) * 3_600 +
    Number(minutes ?? 0) * 60 +
    Number(seconds ?? 0);
  return sign === "-" ? -total : total;
}

/**
 * Writes signed seconds as the shortest ICS duration.
 *
 * @example
 * formatIcsDuration(-900); // "-PT15M"
 */
export function formatIcsDuration(seconds: number): string {
  const size = Math.abs(seconds);
  const days = Math.floor(size / 86_400);
  const hours = Math.floor((size % 86_400) / 3_600);
  const minutes = Math.floor((size % 3_600) / 60);
  const rest = size % 60;
  const time = `${hours ? `${hours}H` : ""}${minutes ? `${minutes}M` : ""}${rest ? `${rest}S` : ""}`;
  const body = `${days ? `${days}D` : ""}${time ? `T${time}` : ""}` || "T0S";
  return `${seconds < 0 ? "-" : ""}P${body}`;
}
