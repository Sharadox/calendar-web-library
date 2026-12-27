import { z } from "zod";
import type { EventContent } from "@sharadox/calendar-web-library/event-content/type";

/**
 * The version of `EventContent` this library writes.
 *
 * @example
 * const content = { version: EVENT_CONTENT_VERSION, title: "Dentist", notes: "", place: "", guests: [], uid: "" };
 */
export const EVENT_CONTENT_VERSION = 1;

/**
 * Checks an event's decrypted content (`EventContent`): every part present, strings possibly empty.
 *
 * @example
 * const content = eventContentSchema.parse(item.content);
 * content.title; // "Dentist"
 */
export const eventContentSchema: z.ZodType<EventContent> = z.object({
  version: z.literal(EVENT_CONTENT_VERSION),
  title: z.string(),
  notes: z.string(),
  place: z.string(),
  guests: z.array(z.object({ name: z.string(), email: z.string() })),
  uid: z.string(),
});
