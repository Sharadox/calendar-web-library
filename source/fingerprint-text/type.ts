import type { CalendarLocale } from "@sharadox/calendar-web-library/calendar-words/type";

export interface FingerprintTextProperties {
  locale: CalendarLocale;
  /** The fingerprint, as end-to-end-encryption-web-library's `fingerprint` gives it: 8 groups of 4, spaced. */
  fingerprint: string;
  /** What it is the fingerprint of, read aloud ("Fingerprint of ana"). */
  label: string;
  className?: string;
}
