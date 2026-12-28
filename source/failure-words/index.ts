import { CALENDAR_WORDS } from "@sharadox/calendar-web-library/calendar-words";
import type { CalendarText } from "@sharadox/calendar-web-library/calendar-words/type";

const REFUSED: Record<string, CalendarText> = CALENDAR_WORDS.common.refused;

/**
 * The words for a change that failed: the account system's refusal when the error carries one (the folder client's
 * `FolderApiError` `refusal`, from end-to-end-encryption-web-library 0.4: `prohibition`, a Ban, which keeps every read;
 * `authorization`, an Access without that Authorization; `authentication`, a sign-in to confirm again; `closed`, not
 * open yet), else the generic "That didn't work". Read by its value, so an error of any copy of the library answers.
 *
 * @example
 * notify(say(failureWords(error), locale), "error");
 */
export function failureWords(error: unknown): CalendarText {
  const refusal = typeof error === "object" && error !== null ? (error as { refusal?: unknown }).refusal : undefined;
  return typeof refusal === "string" && Object.hasOwn(REFUSED, refusal)
    ? REFUSED[refusal]!
    : CALENDAR_WORDS.common.failed;
}
