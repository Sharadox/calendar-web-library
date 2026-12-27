/** A guest of an event: either string may be empty, never absent. */
export type EventGuest = { name: string; email: string };

/**
 * What an event says, end-to-end encrypted as its item's content: every string may be empty (`""`, `[]`), never
 * absent. `uid` is the event's ICS UID, kept so a calendar imported again isn't imported twice.
 */
export type EventContent = {
  version: 1;
  title: string;
  notes: string;
  place: string;
  guests: EventGuest[];
  uid: string;
};
