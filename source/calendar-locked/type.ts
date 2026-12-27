import type { CalendarLocale } from "@sharadox/calendar-web-library/calendar-words/type";

export interface CalendarLockedProperties {
  locale: CalendarLocale;
  /** Unlock With a Passkey (the encryption specialist's unlock); left out when the account has no passkey that can. */
  onPasskeyUnlock?: () => void;
  /** Use Your Recovery Phrase. */
  onRecoveryPhraseUse: () => void;
  /** Which of the two is running (a spinner on its button). */
  pending?: "passkey" | "recovery-phrase" | null;
  className?: string;
}
