/**
 * One time an event happens, as the views draw it (recurrences already expanded by the application): the event's
 * and its calendar's ids, its start and end, whether it lasts all day or repeats, its title and its calendar's color.
 * A timed occurrence's start and end are instants (ISO 8601 with `Z`); an all-day one's are dates (`yyyy-mm-dd`),
 * the end not included, as in ICS.
 */
export interface ViewOccurrence {
  eventId: string;
  folderId: string;
  start: string;
  end: string;
  allDay: boolean;
  recurring: boolean;
  title: string;
  /** Any CSS color ("#1565c0", "rgb(…)"). */
  color: string;
}

/** A timed occurrence's piece on one day: minutes from that day's midnight, and its lane among those it overlaps. */
export interface DaySegment {
  occurrence: ViewOccurrence;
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
