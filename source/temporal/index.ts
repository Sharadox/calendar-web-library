import { Temporal as TemporalPolyfill } from "temporal-polyfill";

/**
 * The platform's own `Temporal` when `scope` has one, otherwise `temporal-polyfill`'s.
 *
 * @example
 * chooseTemporal(globalThis).PlainDate.from("2027-01-04");
 */
export function chooseTemporal(scope: { Temporal?: unknown }): typeof TemporalPolyfill {
  return (scope.Temporal as typeof TemporalPolyfill | undefined) ?? TemporalPolyfill;
}

/**
 * `Temporal`, native where the platform has it (Node 26, current browsers), `temporal-polyfill` elsewhere: the dates,
 * times and time zones every calendar module computes with.
 *
 * @example
 * Temporal.Instant.from("2027-01-04T10:00:00Z").toZonedDateTimeISO("Europe/Lisbon").hour; // 10
 */
export const Temporal = chooseTemporal(globalThis as { Temporal?: unknown });

/** Temporal's types (the polyfill's, which the native one matches), beside the value. */
// eslint-disable-next-line @typescript-eslint/no-namespace
export declare namespace Temporal {
  export type Instant = TemporalPolyfill.Instant;
  export type PlainDate = TemporalPolyfill.PlainDate;
  export type PlainTime = TemporalPolyfill.PlainTime;
  export type PlainDateTime = TemporalPolyfill.PlainDateTime;
  export type PlainYearMonth = TemporalPolyfill.PlainYearMonth;
  export type ZonedDateTime = TemporalPolyfill.ZonedDateTime;
}
