import type { CalendarLocale } from "@sharadox/calendar-web-library/calendar-words/type";
import type { ShareAccount } from "@sharadox/calendar-web-library/calendar-share-dialog/type";

/**
 * Who shared a calendar with this account: their Identifier, their Name when they show one, and their fingerprint
 * (end-to-end-encryption-web-library's `fingerprint`: 8 groups of 4). From folder-client's `memberList`: the
 * member who invited this account (today the calendar's owner, the member with `owner: true`, as `folderList`
 * doesn't name the inviter).
 */
export type CalendarSharer = ShareAccount;

export interface CalendarInvitationDialogProperties {
  open: boolean;
  locale: CalendarLocale;
  /** The calendar's name. */
  calendarName: string;
  /** Who shared it; null while it is read (its place waits, and Accept can't be pressed). */
  sharer: CalendarSharer | null;
  /** Accepts the invitation: true once accepted (the dialog closes), false to stay. */
  onAccept: () => Promise<boolean>;
  onClose: () => void;
}
