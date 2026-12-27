import { addDays } from "@sharadox/time-web-library/day-add";
import { zonedParts, zonedTime } from "@sharadox/time-web-library/zoned-time";
import type { DaySegment } from "@sharadox/calendar-web-library/occurrence-layout/type";
import type { Occurrence } from "@sharadox/calendar-web-library/occurrence/type";

const DAY_MINUTES = 1440;
/** The shortest a timed occurrence is drawn, so one with no length still shows. */
const SHORTEST = 20;

/** An ISO date's days since 1970. */
const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000;

/** An instant's minutes since 1970 as a wall clock in the time zone reads it. */
function wallMinutes(instant: string, timeZone: string): number {
  const { date, minutes } = zonedParts(new Date(instant), timeZone);
  return dayNumber(date) * DAY_MINUTES + minutes;
}

/**
 * The key of one occurrence among all those drawn: its event and its start, so a repeating event's occurrences
 * stay apart.
 *
 * @example
 * occurrenceKey({ eventId: "a", start: "2027-07-05T08:00:00Z", … }); // "a|2027-07-05T08:00:00Z"
 */
export function occurrenceKey(occurrence: Occurrence): string {
  return `${occurrence.eventId}|${occurrence.start}`;
}

/**
 * The all-day occurrences that cover a day (the end date not included), the earliest first, then by title.
 *
 * @example
 * allDayOnDay(occurrences, "2027-07-05");
 */
export function allDayOnDay(occurrences: readonly Occurrence[], iso: string): Occurrence[] {
  return occurrences
    .filter(({ allDay, start, end }) => allDay && start <= iso && iso < end)
    .sort((first, second) => first.start.localeCompare(second.start) || first.title.localeCompare(second.title));
}

/** The timed occurrences touching a day, cut to it, in wall-clock minutes from its midnight, sorted by start. */
function timedPieces(occurrences: readonly Occurrence[], iso: string, timeZone: string) {
  const from = dayNumber(iso) * DAY_MINUTES;
  return occurrences
    .filter(({ allDay }) => !allDay)
    .map((occurrence) => {
      const start = wallMinutes(occurrence.start, timeZone);
      const end = Math.max(wallMinutes(occurrence.end, timeZone), start + SHORTEST);
      return {
        occurrence,
        start: Math.max(start, from) - from,
        end: Math.min(end, from + DAY_MINUTES) - from,
        continuesBefore: start < from,
        continuesAfter: end > from + DAY_MINUTES,
      };
    })
    .filter(({ start, end }) => start < DAY_MINUTES && end > 0)
    .sort((first, second) => first.start - second.start || second.end - first.end);
}

/**
 * Every occurrence on a day, as a month cell or an agenda lists them: the all-day ones first, then the timed ones
 * by start (on the time zone's wall clock).
 *
 * @example
 * occurrencesOnDay(occurrences, "2027-07-05", "Europe/Lisbon");
 */
export function occurrencesOnDay(occurrences: readonly Occurrence[], iso: string, timeZone: string): Occurrence[] {
  return [
    ...allDayOnDay(occurrences, iso),
    ...timedPieces(occurrences, iso, timeZone).map(({ occurrence }) => occurrence),
  ];
}

/**
 * A day's timed occurrences placed on its hours: minutes from midnight (cut at the day's edges, 20 minutes at
 * least) and lanes, those that overlap side by side, each cluster of overlaps sharing its lane count.
 *
 * @example
 * daySegments(occurrences, "2027-07-05", "Europe/Lisbon"); // [{ start: 540, end: 600, lane: 0, lanes: 1, … }]
 */
export function daySegments(occurrences: readonly Occurrence[], iso: string, timeZone: string): DaySegment[] {
  const placed: DaySegment[] = [];
  let cluster: DaySegment[] = [];
  let clusterEnd = -1;
  let laneEnds: number[] = [];
  const closeCluster = () => {
    for (const segment of cluster) segment.lanes = laneEnds.length;
    cluster = [];
    laneEnds = [];
  };
  for (const piece of timedPieces(occurrences, iso, timeZone)) {
    if (piece.start >= clusterEnd) closeCluster();
    let lane = laneEnds.findIndex((end) => end <= piece.start);
    if (lane < 0) lane = laneEnds.length;
    laneEnds[lane] = piece.end;
    const segment = { ...piece, lane, lanes: 1 };
    cluster.push(segment);
    placed.push(segment);
    clusterEnd = Math.max(clusterEnd, piece.end);
  }
  closeCluster();
  return placed;
}

/**
 * The instant a wall clock in the time zone shows `minutes` after midnight on a day (1440: the next midnight), as
 * ISO 8601 with `Z`.
 *
 * @example
 * instantAt("2027-07-05", 570, "Europe/Lisbon"); // "2027-07-05T08:30:00.000Z"
 */
export function instantAt(iso: string, minutes: number, timeZone: string): string {
  const day = minutes >= DAY_MINUTES ? addDays(iso, 1) : iso;
  const rest = minutes % DAY_MINUTES;
  const time = `${String(Math.floor(rest / 60)).padStart(2, "0")}:${String(rest % 60).padStart(2, "0")}`;
  return zonedTime(day, time, timeZone).toISOString();
}
