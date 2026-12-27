import { Temporal } from "@sharadox/calendar-web-library/temporal";
import { escapeIcsText, foldIcsLine } from "@sharadox/calendar-web-library/ics-line";
import { formatIcsDuration } from "@sharadox/calendar-web-library/ics-duration";
import { parseRecurrence } from "@sharadox/calendar-web-library/recurrence-parse";
import { formatRecurrence } from "@sharadox/calendar-web-library/recurrence-format";
import type { EventSchedule } from "@sharadox/calendar-web-library/event-schedule/type";
import type { IcsFormatEvent, IcsFormatOptions } from "@sharadox/calendar-web-library/ics-format/type";

/** `2027-01-04T10:00:00` → `20270104T100000`; `2027-01-04` → `20270104`. */
const compact = (text: string) => text.replaceAll(/[-:]/g, "").replace(/\.\d+/, "");

const utcText = (instant: Temporal.Instant) => `${compact(instant.toString({ smallestUnit: "second" }).slice(0, 19))}Z`;
const wallText = (instant: Temporal.Instant, timeZone: string) =>
  compact(instant.toZonedDateTimeISO(timeZone).toPlainDateTime().toString({ smallestUnit: "second" }));

/** A parameter value, quoted when it holds a character that would end it. */
const parameter = (value: string) => (/[;:,"]/.test(value) ? `"${value.replaceAll('"', "'")}"` : value);

/** A VTIMEZONE for a zone: every change of its offset between two years, as its own STANDARD or DAYLIGHT part. */
function timeZoneBlock(timeZone: string, firstYear: number, lastYear: number): string[] {
  const offsetText = (nanoseconds: number) => {
    const minutes = Math.round(nanoseconds / 60e9);
    const size = Math.abs(minutes);
    return `${minutes < 0 ? "-" : "+"}${String(Math.floor(size / 60)).padStart(2, "0")}${String(size % 60).padStart(2, "0")}`;
  };
  const lines = ["BEGIN:VTIMEZONE", `TZID:${timeZone}`, `X-LIC-LOCATION:${timeZone}`];
  let zoned = Temporal.PlainDate.from({ year: firstYear, month: 1, day: 1 }).toZonedDateTime(timeZone);
  const start = zoned;
  const changes: string[][] = [];
  const end = Temporal.PlainDate.from({ year: lastYear + 1, month: 1, day: 1 }).toZonedDateTime(timeZone);
  for (;;) {
    const next = zoned.getTimeZoneTransition("next");
    if (next === null || Temporal.ZonedDateTime.compare(next, end) >= 0) break;
    const before = next.subtract({ nanoseconds: 1 }).offsetNanoseconds;
    const after = next.offsetNanoseconds;
    const kind = after > before ? "DAYLIGHT" : "STANDARD";
    const local = next.toInstant().add({ nanoseconds: before }).toZonedDateTimeISO("UTC").toPlainDateTime();
    changes.push([
      `BEGIN:${kind}`,
      `DTSTART:${compact(local.toString({ smallestUnit: "second" }))}`,
      `TZOFFSETFROM:${offsetText(before)}`,
      `TZOFFSETTO:${offsetText(after)}`,
      `END:${kind}`,
    ]);
    zoned = next;
  }
  if (changes.length === 0) {
    const offset = offsetText(start.offsetNanoseconds);
    changes.push([
      "BEGIN:STANDARD",
      "DTSTART:19700101T000000",
      `TZOFFSETFROM:${offset}`,
      `TZOFFSETTO:${offset}`,
      "END:STANDARD",
    ]);
  }
  return [...lines, ...changes.flat(), "END:VTIMEZONE"];
}

/** A rule for an event with a TZID start: its UNTIL in UTC, as RFC 5545 requires then. */
function ruleText(schedule: EventSchedule): string {
  const rule = parseRecurrence(schedule.rule!);
  if (schedule.allDay || rule.until === null || rule.until.kind === "instant") return formatRecurrence(rule);
  const instant =
    rule.until.kind === "floating"
      ? Temporal.PlainDateTime.from(rule.until.value).toZonedDateTime(schedule.timeZone).toInstant()
      : Temporal.PlainDate.from(rule.until.value)
          .add({ days: 1 })
          .toZonedDateTime(schedule.timeZone)
          .toInstant()
          .subtract({ seconds: 1 });
  return formatRecurrence({ ...rule, until: { kind: "instant", value: instant.toString({ smallestUnit: "second" }) } });
}

/**
 * Writes events as an ICS file (RFC 5545): a VCALENDAR with the caller's PRODID, each event a VEVENT with its UID
 * (the content's, else its id), DTSTAMP, SUMMARY, DESCRIPTION, LOCATION, ATTENDEE for each guest, and its schedule:
 * an all-day event in dates (`VALUE=DATE`); a timed one in its own zone's wall time (TZID, with a VTIMEZONE of the
 * zone's offset changes over the years it covers: ten more for a repeating event), so it repeats right across the
 * clocks changing and keeps its zone (the zone most events use is the calendar's `X-WR-TIMEZONE`, which all-day events
 * read back), with RRULE (UNTIL in UTC) and EXDATE; each reminder a DISPLAY VALARM. Lines are folded to 75
 * octets and end in CRLF.
 *
 * @example
 * const text = formatIcs(events, { productId: "-//Example//Calendar//EN", name: "Work" });
 */
export function formatIcs(events: IcsFormatEvent[], { productId, name, stamp }: IcsFormatOptions): string {
  const stamped = utcText(stamp === undefined ? Temporal.Now.instant() : Temporal.Instant.from(stamp));
  const zones = new Map<string, { first: number; last: number }>();
  const body = events.flatMap(({ id, content, schedule }) => {
    const lines = [
      "BEGIN:VEVENT",
      `UID:${escapeIcsText(content.uid || id || crypto.randomUUID())}`,
      `DTSTAMP:${stamped}`,
    ];
    if (schedule.allDay) {
      lines.push(`DTSTART;VALUE=DATE:${compact(schedule.start)}`, `DTEND;VALUE=DATE:${compact(schedule.end)}`);
    } else {
      const { timeZone } = schedule;
      const start = Temporal.Instant.from(schedule.start);
      const year = start.toZonedDateTimeISO(timeZone).year;
      const known = zones.get(timeZone) ?? { first: year, last: year };
      const reach = schedule.rule === null ? year : year + 10;
      zones.set(timeZone, { first: Math.min(known.first, year), last: Math.max(known.last, reach) });
      lines.push(
        `DTSTART;TZID=${timeZone}:${wallText(start, timeZone)}`,
        `DTEND;TZID=${timeZone}:${wallText(Temporal.Instant.from(schedule.end), timeZone)}`,
      );
    }
    if (schedule.rule !== null) lines.push(`RRULE:${ruleText(schedule)}`);
    for (const exclusion of schedule.exclusions)
      lines.push(
        schedule.allDay
          ? `EXDATE;VALUE=DATE:${compact(exclusion)}`
          : `EXDATE;TZID=${schedule.timeZone}:${wallText(Temporal.Instant.from(exclusion), schedule.timeZone)}`,
      );
    if (content.title) lines.push(`SUMMARY:${escapeIcsText(content.title)}`);
    if (content.notes) lines.push(`DESCRIPTION:${escapeIcsText(content.notes)}`);
    if (content.place) lines.push(`LOCATION:${escapeIcsText(content.place)}`);
    for (const guest of content.guests)
      lines.push(`ATTENDEE${guest.name ? `;CN=${parameter(guest.name)}` : ""}:mailto:${guest.email}`);
    for (const reminder of schedule.reminders)
      lines.push(
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        `DESCRIPTION:${escapeIcsText(content.title || "Reminder")}`,
        `TRIGGER:${formatIcsDuration(-reminder)}`,
        "END:VALARM",
      );
    lines.push("END:VEVENT");
    return lines;
  });
  const zonesText = [...zones].flatMap(([timeZone, { first, last }]) => timeZoneBlock(timeZone, first, last));
  const header = ["BEGIN:VCALENDAR", "VERSION:2.0", `PRODID:${productId}`, "CALSCALE:GREGORIAN"];
  if (name !== undefined) header.push(`X-WR-CALNAME:${escapeIcsText(name)}`);
  const counts = new Map<string, number>();
  for (const { schedule } of events) counts.set(schedule.timeZone, (counts.get(schedule.timeZone) ?? 0) + 1);
  const common = [...counts].sort((one, two) => two[1] - one[1])[0];
  if (common) header.push(`X-WR-TIMEZONE:${common[0]}`);
  return [...header, ...zonesText, ...body, "END:VCALENDAR"].map(foldIcsLine).join("\r\n") + "\r\n";
}
