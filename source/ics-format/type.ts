import type { IcsEvent } from "@sharadox/calendar-web-library/ics-parse/type";

/** An event to write: what `parseIcs` reads, with an id to use as its UID when its content has none. */
export type IcsFormatEvent = IcsEvent & { id?: string };

/**
 * How to write the calendar: its `productId` (PRODID, the caller's: `-//Example//Calendar//EN`), an optional `name`
 * (X-WR-CALNAME), and the DTSTAMP instant (now unless given).
 */
export type IcsFormatOptions = { productId: string; name?: string; stamp?: string };
