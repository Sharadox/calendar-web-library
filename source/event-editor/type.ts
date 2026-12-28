import type { ReactNode } from "react";
import type { EncryptionBadgeWords } from "@sharadox/interface-web-library/encryption-badge/type";
import type { CalendarLocale } from "@sharadox/calendar-web-library/calendar-words/type";

/** A guest of an event. */
export interface EventGuest {
  /** Their name ("" when only the email is known). */
  name: string;
  email: string;
}

/**
 * What the editor edits and gives back: the event's content (title, place, notes, guests: end-to-end encrypted)
 * and its schedule (readable, for reminders), and its calendar.
 */
export interface EventDraft {
  title: string;
  place: string;
  notes: string;
  guests: EventGuest[];
  allDay: boolean;
  /** A timed event's instants (ISO 8601 with `Z`); an all-day one's dates (`yyyy-mm-dd`), the end not included. */
  start: string;
  end: string;
  /** The time zone the event's times are written in (IANA). */
  timeZone: string;
  /** An RFC 5545 RRULE value (without "RRULE:"), or null when it doesn't repeat. */
  rule: string | null;
  /** Seconds before the start. */
  reminders: number[];
  /** The calendar (folder) it belongs to. */
  folderId: string;
}

/** A calendar the event can go in. */
export interface EventEditorCalendar {
  id: string;
  name: string;
  color: string;
}

/** For a repeating event: this occurrence only, or every one. */
export type EventEditScope = "this" | "all";

export interface EventEditorProperties {
  open: boolean;
  locale: CalendarLocale;
  /** The event (a new one's first values: from a drag, or the day chosen). */
  event: EventDraft;
  /** Whether it already exists (Edit Event, with Delete) or is being created. */
  existing: boolean;
  /** Whether the existing event repeats: saving or deleting then asks This Event or All Events. */
  recurring?: boolean;
  /** The calendars it can go in (those the person may write to). */
  calendars: readonly EventEditorCalendar[];
  /** The time zones offered (every one the browser knows unless told). */
  timeZones?: readonly string[];
  /** Today (an ISO date) and the first day of the week, for the date fields. */
  today?: string;
  weekStart?: number;
  /** Saves (scope null unless a repeating event's): true once saved; false keeps the editor open as it is. */
  onSave: (draft: EventDraft, scope: EventEditScope | null) => Promise<boolean>;
  /** Deletes the existing event (the scope as for saving): true once deleted. */
  onDelete?: (scope: EventEditScope | null) => Promise<boolean>;
  onClose: () => void;
  /**
   * Shows the event without letting it change (its calendar waits for a new key, and this member can't give it):
   * every field, Save and Delete disabled; Cancel still closes.
   */
  readOnly?: boolean;
  /** Shown above the event: calendar-rotation-notice's card while its calendar waits for a new key. */
  notice?: ReactNode;
  /**
   * Shown under each reminder row, given that reminder's offset (seconds before the start) and its place in the list:
   * for a site's own per-reminder settings (Sharadox Calendar's channels). Nothing unless given.
   */
  renderReminder?: (offsetSeconds: number, index: number) => ReactNode;
  /** The encryption badges' words (interface-web-library's `ENCRYPTION_BADGE_WORDS` in the reader's language unless told). */
  encryptionWords?: EncryptionBadgeWords;
}
