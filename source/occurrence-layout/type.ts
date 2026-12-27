import type { Occurrence } from "@sharadox/calendar-web-library/occurrence/type";

/** A timed occurrence's piece on one day: minutes from that day's midnight, and its lane among those it overlaps. */
export interface DaySegment {
  occurrence: Occurrence;
  /** Minutes after midnight, 0 to 1440, on the wall clock of the time zone. */
  start: number;
  end: number;
  /** Its lane (from 0) and how many lanes its cluster of overlapping occurrences shares. */
  lane: number;
  lanes: number;
  /** Whether it began on an earlier day, or goes on after this one. */
  continuesBefore: boolean;
  continuesAfter: boolean;
}
