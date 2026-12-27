/**
 * A recurrence rule this library can't read or doesn't support, with the reason in plain words.
 *
 * @example
 * try {
 *   parseRecurrence("FREQ=HOURLY");
 * } catch (error) {
 *   if (error instanceof RecurrenceError) console.log(error.message); // "FREQ=HOURLY isn't supported…"
 * }
 */
export class RecurrenceError extends Error {
  override readonly name = "RecurrenceError";
}
