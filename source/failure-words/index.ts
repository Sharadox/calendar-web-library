import { CALENDAR_WORDS } from "@sharadox/calendar-web-library/calendar-words";
import type { CalendarText } from "@sharadox/calendar-web-library/calendar-words/type";

const REFUSED: Record<string, CalendarText> = CALENDAR_WORDS.common.refused;
const ROTATION: Record<string, CalendarText> = CALENDAR_WORDS.rotation.refused;

/**
 * The words for a change that failed: the account system's refusal when the error carries one (the folder client's
 * `FolderApiError` `refusal`, from end-to-end-encryption-web-library 0.4: `prohibition`, a Ban, which keeps every read;
 * `authorization`, an Access without that Authorization; `authentication`, a sign-in to confirm again; `closed`, not
 * open yet); a write refused (409) while its calendar waits for a new key, as the calendar client marks it (`rotation`:
 * `renew` for a member who may share, `wait` for one who can't); else the generic "That didn't work". Read by its
 * value, so an error of any copy of the library answers.
 *
 * @example
 * notify(say(failureWords(error), locale), "error");
 */
export function failureWords(error: unknown): CalendarText {
  const { refusal, rotation, status } = (typeof error === "object" && error !== null ? error : {}) as {
    refusal?: unknown;
    rotation?: unknown;
    status?: unknown;
  };
  if (typeof refusal === "string" && Object.hasOwn(REFUSED, refusal)) return REFUSED[refusal]!;
  if (status === 409 && typeof rotation === "string" && Object.hasOwn(ROTATION, rotation)) return ROTATION[rotation]!;
  return CALENDAR_WORDS.common.failed;
}
