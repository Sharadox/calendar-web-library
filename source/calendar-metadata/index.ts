import { z } from "zod";
import type { CalendarMetadata } from "@sharadox/calendar-web-library/calendar-metadata/type";

/**
 * Checks a calendar's decrypted metadata (`CalendarMetadata`): a name and a color (any CSS color the interface
 * understands), and a description that may be empty.
 *
 * @example
 * const { name, color } = calendarMetadataSchema.parse(folder.metadata);
 */
export const calendarMetadataSchema: z.ZodType<CalendarMetadata> = z.object({
  name: z.string().min(1).max(256),
  color: z.string().min(1).max(64),
  description: z.string().max(10_000),
});
