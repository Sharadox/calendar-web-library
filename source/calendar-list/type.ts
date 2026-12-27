import type { CalendarLocale } from "@sharadox/calendar-web-library/calendar-words/type";

/** A calendar in the side panel. */
export interface CalendarListItem {
  id: string;
  name: string;
  /** Any CSS color. */
  color: string;
  /** Whether its events are shown. */
  visible: boolean;
  /** Shared with others, or shared with this account by someone else. */
  shared?: boolean;
  /** Shared with this account and not accepted yet. */
  pending?: boolean;
  /** What this account may do with it (true unless told): Rename, Color and Share need `share`; Delete needs `delete`. */
  canShare?: boolean;
  canDelete?: boolean;
}

export interface CalendarListProperties {
  locale: CalendarLocale;
  calendars: readonly CalendarListItem[];
  /** Shows or hides a calendar's events (the box flips at once): false when it failed, so it flips back. */
  onVisibleChange: (id: string, visible: boolean) => Promise<boolean> | boolean;
  onAdd: () => void;
  onRename: (id: string) => void;
  onColor: (id: string) => void;
  onShare: (id: string) => void;
  onExport: (id: string) => void;
  onDelete: (id: string) => void;
  /** Accept Invitation, for a pending calendar (left out: no such action). */
  onAccept?: (id: string) => void;
  className?: string;
}
