import { z } from "zod";
import { isAllDayDate, isInstant } from "@sharadox/calendar-web-library/event-schedule";
import type { Occurrence } from "@sharadox/calendar-web-library/occurrence/type";

/**
 * Checks an occurrence (`Occurrence`): its times in the form its kind needs, its end not before its start.
 *
 * @example
 * occurrenceSchema.parse({ eventId, folderId, start: "2027-01-04T10:00:00Z", end: "2027-01-04T11:00:00Z", allDay: false, recurring: false, title: "Dentist", color: "#3366ff" });
 */
export const occurrenceSchema: z.ZodType<Occurrence> = z
  .object({
    eventId: z.string(),
    folderId: z.string(),
    start: z.string(),
    end: z.string(),
    allDay: z.boolean(),
    recurring: z.boolean(),
    title: z.string(),
    color: z.string(),
  })
  .refine((occurrence) => {
    const form = occurrence.allDay ? isAllDayDate : isInstant;
    return form(occurrence.start) && form(occurrence.end) && occurrence.end >= occurrence.start;
  }, "times in the form of the occurrence's kind, the end not before the start");
