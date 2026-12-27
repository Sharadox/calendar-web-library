import type { EncryptionBadgeWords } from "@sharadox/interface-web-library/encryption-badge/type";
import type { CalendarLocale } from "@sharadox/calendar-web-library/calendar-words/type";

/** A calendar's own details: its folder's metadata, end-to-end encrypted. */
export interface CalendarDetails {
  name: string;
  /** Any CSS color (one of `CALENDAR_COLORS`' unless an import brought another). */
  color: string;
  description: string;
}

export interface CalendarFormDialogProperties {
  open: boolean;
  locale: CalendarLocale;
  /** Add Calendar, or Edit Calendar (Rename, Color). */
  mode: "add" | "edit";
  /** The calendar's details now (a new one's first: the first color unless told). */
  value?: CalendarDetails;
  /** Saves: true once saved (the dialog closes), false keeps it open as typed. */
  onSave: (details: CalendarDetails) => Promise<boolean>;
  onClose: () => void;
  /** The encryption badges' words (interface-web-library's `ENCRYPTION_BADGE_WORDS` in the reader's language unless told). */
  encryptionWords?: EncryptionBadgeWords;
}
