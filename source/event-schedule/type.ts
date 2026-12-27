/**
 * When an event happens: the readable part of an event, stored beside its encrypted content so the server can send
 * reminders ("Not Encrypted"). A timed event's `start` and `end` are UTC instants (ISO 8601 ending in `Z`); an
 * all-day event's are plain dates (`YYYY-MM-DD`), `end` exclusive as in ICS. `timeZone` (IANA) is where its wall
 * time repeats. `rule` is an RFC 5545 RRULE value without `RRULE:`, or null; `exclusions` are the starts of
 * occurrences left out (EXDATE), in the same form as `start`; `reminders` are seconds before the start.
 */
export type EventSchedule = {
  start: string;
  end: string;
  timeZone: string;
  allDay: boolean;
  rule: string | null;
  exclusions: string[];
  reminders: number[];
};
