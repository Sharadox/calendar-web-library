/**
 * One time an event happens, as the calendar's views draw it: already expanded from its schedule, the title
 * decrypted, the calendar's color. `start` and `end` are UTC instants for a timed event, plain dates (end exclusive)
 * for an all-day one; `recurring` says the event repeats. `listOccurrences` answers them, and the month, week, day
 * and agenda views take them as they are.
 */
export type Occurrence = {
  eventId: string;
  folderId: string;
  start: string;
  end: string;
  allDay: boolean;
  recurring: boolean;
  title: string;
  /** Any CSS color ("#1565c0", "rgb(…)"). */
  color: string;
};
