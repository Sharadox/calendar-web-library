import { Temporal } from "@sharadox/calendar-web-library/temporal";
import { readIcsLines, unescapeIcsText } from "@sharadox/calendar-web-library/ics-line";
import type { IcsLine } from "@sharadox/calendar-web-library/ics-line/type";
import { parseIcsDuration } from "@sharadox/calendar-web-library/ics-duration";
import { resolveTimeZone } from "@sharadox/calendar-web-library/time-zone-resolve";
import { parseRecurrence } from "@sharadox/calendar-web-library/recurrence-parse";
import { formatRecurrence } from "@sharadox/calendar-web-library/recurrence-format";
import { eventScheduleSchema } from "@sharadox/calendar-web-library/event-schedule";
import { EVENT_CONTENT_VERSION } from "@sharadox/calendar-web-library/event-content";
import type { EventGuest } from "@sharadox/calendar-web-library/event-content/type";
import type {
  IcsEvent,
  IcsParseOptions,
  IcsParseResult,
  IcsSkip,
  IcsSkipReason,
} from "@sharadox/calendar-web-library/ics-parse/type";

/**
 * Every reason an event can be skipped for, in the order `IcsSkipReason` documents them, for an interface to
 * translate them all.
 *
 * @example
 * ICS_SKIP_REASONS.includes(skip.reason); // true
 */
export const ICS_SKIP_REASONS: readonly IcsSkipReason[] = [
  "unterminated",
  "cancelled",
  "missing-start",
  "unknown-time-zone",
  "unsupported-rule",
  "duplicate",
  "invalid",
];

/** An event's reason to be skipped. */
class Skip extends Error {
  readonly reason: IcsSkipReason;
  constructor(reason: IcsSkipReason) {
    super(reason);
    this.reason = reason;
  }
}

/** A time as an ICS property gives it: a date, or a date and time in UTC, in a zone, or floating. */
type IcsTime = { date: Temporal.PlainDate; time: Temporal.PlainTime | null; zone: string | null; utc: boolean };

const readTime = (line: IcsLine): IcsTime => readTimeValue(line.value, line);

function readTimeValue(value: string, line: IcsLine): IcsTime {
  const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z?))?$/.exec(value.trim());
  if (!match) throw new Skip("invalid");
  const [, year, month, day, hour, minute, second, utc] = match;
  try {
    const date = Temporal.PlainDate.from({ year: +year!, month: +month!, day: +day! }, { overflow: "reject" });
    const time =
      hour === undefined
        ? null
        : Temporal.PlainTime.from(
            { hour: +hour, minute: +minute!, second: Math.min(+second!, 59) },
            { overflow: "reject" },
          );
    if (line.parameters.VALUE === "DATE" && time) throw new RangeError("a date with a time");
    const tzid = line.parameters.TZID;
    let zone: string | null = null;
    if (tzid !== undefined && !utc && time) {
      zone = resolveTimeZone(tzid);
      if (zone === null) throw new Skip("unknown-time-zone");
    }
    return { date, time, zone, utc: utc === "Z" };
  } catch (error) {
    if (error instanceof Skip) throw error;
    throw new Skip("invalid");
  }
}

/** A timed ICS time as an instant: UTC as it is, a zoned or floating one in its zone. */
const instantOf = (time: IcsTime, floatingZone: string): Temporal.Instant =>
  time.utc
    ? time.date.toPlainDateTime(time.time!).toZonedDateTime("UTC").toInstant()
    : time.date
        .toPlainDateTime(time.time!)
        .toZonedDateTime(time.zone ?? floatingZone)
        .toInstant();

/** Who an ATTENDEE or ORGANIZER line names. */
const guestOf = (line: IcsLine): EventGuest => ({
  name: line.parameters.CN ?? "",
  email: line.value.replace(/^mailto:/i, ""),
});

type Block = { lines: IcsLine[]; alarms: IcsLine[][]; line: number };

/** Turns one VEVENT into an event, and the original start it replaces when it is a RECURRENCE-ID override. */
function readEvent(block: Block, defaultZone: string): { event: IcsEvent; uid: string; replaces: string | null } {
  const first = (name: string) => block.lines.find((line) => line.name === name);
  const text = (name: string) => unescapeIcsText(first(name)?.value ?? "");
  if (text("STATUS").toUpperCase() === "CANCELLED") throw new Skip("cancelled");
  const startLine = first("DTSTART");
  if (!startLine) throw new Skip("missing-start");
  const start = readTime(startLine);
  const allDay = start.time === null;
  const timeZone = start.zone ?? defaultZone;
  const endLine = first("DTEND");
  const durationLine = first("DURATION");
  const duration = durationLine ? parseIcsDuration(durationLine.value.trim()) : null;
  if (durationLine && duration === null) throw new Skip("invalid");

  let startText: string;
  let endText: string;
  const dateText = (time: IcsTime) => time.date.toString();
  const instantText = (time: IcsTime) => instantOf(time, timeZone).toString();
  if (allDay) {
    startText = dateText(start);
    const end = endLine ? readTime(endLine) : null;
    endText = end
      ? dateText(end)
      : start.date.add({ days: duration === null ? 1 : Math.max(1, Math.round(duration / 86_400)) }).toString();
  } else {
    const startInstant = instantOf(start, timeZone);
    startText = startInstant.toString();
    const end = endLine ? readTime(endLine) : null;
    endText = end
      ? end.time === null
        ? end.date.toPlainDateTime().toZonedDateTime(timeZone).toInstant().toString()
        : instantText(end)
      : startInstant.add({ seconds: duration ?? 0 }).toString();
  }

  const ruleLine = first("RRULE");
  let rule: string | null = null;
  if (ruleLine) {
    try {
      rule = formatRecurrence(parseRecurrence(ruleLine.value.trim()));
    } catch {
      throw new Skip("unsupported-rule");
    }
  }
  const exclusions = block.lines
    .filter((line) => line.name === "EXDATE")
    .flatMap((line) => line.value.split(",").map((value) => readTimeValue(value, line)))
    .map((time) => {
      if (allDay) return dateText(time);
      if (time.time === null)
        return time.date.toPlainDateTime(start.time!).toZonedDateTime(timeZone).toInstant().toString();
      return instantText(time);
    });

  const startSeconds = allDay ? null : Date.parse(startText) / 1000;
  const lengthSeconds = allDay
    ? Temporal.PlainDate.from(startText).until(endText, { largestUnit: "days" }).days * 86_400
    : (Date.parse(endText) - Date.parse(startText)) / 1000;
  const reminders = block.alarms.flatMap((alarm) => {
    const action = alarm
      .find((line) => line.name === "ACTION")
      ?.value.trim()
      .toUpperCase();
    const trigger = alarm.find((line) => line.name === "TRIGGER");
    if ((action !== "DISPLAY" && action !== "EMAIL") || !trigger) return [];
    if (trigger.parameters.VALUE === "DATE-TIME") {
      if (startSeconds === null) return [];
      const at = instantOf(readTimeValue(trigger.value, trigger), timeZone).epochMilliseconds / 1000;
      return [Math.round(startSeconds - at)];
    }
    const offset = parseIcsDuration(trigger.value.trim());
    if (offset === null) return [];
    return [(trigger.parameters.RELATED === "END" ? -(lengthSeconds + offset) : -offset) || 0];
  });

  const guests = new Map<string, EventGuest>();
  for (const line of block.lines)
    if (line.name === "ORGANIZER" || line.name === "ATTENDEE") {
      const guest = guestOf(line);
      const key = guest.email.toLowerCase() || guest.name;
      if (key && !guests.has(key)) guests.set(key, guest);
    }

  const schedule = {
    start: startText,
    end: endText,
    timeZone,
    allDay,
    rule,
    exclusions: [...new Set(exclusions)],
    reminders: [...new Set(reminders)].slice(0, 20),
  };
  const checked = eventScheduleSchema.safeParse(schedule);
  if (!checked.success) throw new Skip("invalid");

  const uid = text("UID");
  const recurrenceLine = first("RECURRENCE-ID");
  let replaces: string | null = null;
  if (recurrenceLine) {
    const original = readTime(recurrenceLine);
    replaces = original.time === null ? dateText(original) : instantText(original);
  }
  return {
    uid,
    replaces,
    event: {
      content: {
        version: EVENT_CONTENT_VERSION,
        title: text("SUMMARY"),
        notes: text("DESCRIPTION"),
        place: text("LOCATION"),
        guests: [...guests.values()],
        uid: replaces === null || uid === "" ? uid : `${uid}/${replaces}`,
      },
      schedule: checked.data,
    },
  };
}

/**
 * Reads an ICS file (RFC 5545), as Google Calendar, Proton Calendar and others export them, into events: lines
 * unfolded and unescaped; DTSTART with DTEND, DURATION or neither; dates (all-day), UTC, zoned (IANA TZID, Windows
 * names through `resolveTimeZone`) and floating times (in the file's `X-WR-TIMEZONE`, or `timeZone`); RRULE; EXDATE;
 * RECURRENCE-ID overrides, which become events of their own (their `uid` is `<UID>/<original start>`) while their
 * original occurrence is excluded from the repeating event; DISPLAY and EMAIL alarms with a relative or absolute
 * TRIGGER as reminders; SUMMARY, DESCRIPTION, LOCATION; ORGANIZER and ATTENDEE as guests; UID. VTIMEZONE blocks are
 * ignored (TZIDs are read by name). A cancelled event, a second one with the same UID (and RECURRENCE-ID), or one it
 * can't read, is skipped with its reason (an `IcsSkipReason` identifier, never text) and line: it never throws for
 * one bad event.
 *
 * @example
 * const { events, skipped } = parseIcs(text, { timeZone: "Europe/Lisbon" });
 */
export function parseIcs(text: string, { timeZone }: IcsParseOptions): IcsParseResult {
  const lines = readIcsLines(text);
  const named = lines.find((line) => line.name === "X-WR-TIMEZONE");
  const defaultZone = (named && resolveTimeZone(named.value)) ?? timeZone;
  const blocks: Block[] = [];
  const skipped: IcsSkip[] = [];
  let block: Block | null = null;
  let alarm: IcsLine[] | null = null;
  let nested = 0;
  for (const line of lines) {
    const kind = line.value.trim().toUpperCase();
    if (line.name === "BEGIN" && kind === "VEVENT") {
      if (block) skipped.push({ reason: "unterminated", line: block.line });
      block = { lines: [], alarms: [], line: line.line };
      alarm = null;
      nested = 0;
    } else if (!block) continue;
    else if (line.name === "END" && kind === "VEVENT") {
      blocks.push(block);
      block = null;
    } else if (line.name === "BEGIN" && kind === "VALARM" && nested === 0) {
      alarm = [];
      block.alarms.push(alarm);
    } else if (line.name === "END" && kind === "VALARM" && alarm) alarm = null;
    else if (line.name === "BEGIN") nested += 1;
    else if (line.name === "END") nested = Math.max(0, nested - 1);
    else if (alarm) alarm.push(line);
    else if (nested === 0) block.lines.push(line);
  }
  if (block) skipped.push({ reason: "unterminated", line: block.line });

  const read: { event: IcsEvent; uid: string; replaces: string | null }[] = [];
  const seen = new Set<string>();
  for (const each of blocks)
    try {
      const entry = readEvent(each, defaultZone);
      const key = `${entry.uid}\n${entry.replaces}`;
      if (entry.uid !== "" && seen.has(key)) throw new Skip("duplicate");
      seen.add(key);
      read.push(entry);
    } catch (error) {
      // A Skip says why; anything else this reader didn't foresee still skips only this event, as one it can't read.
      skipped.push({ reason: error instanceof Skip ? error.reason : "invalid", line: each.line });
    }
  const masters = new Map(read.filter(({ replaces }) => replaces === null).map((entry) => [entry.uid, entry.event]));
  for (const { uid, replaces } of read) {
    const master = uid === "" || replaces === null ? undefined : masters.get(uid);
    if (master && !master.schedule.exclusions.includes(replaces!)) master.schedule.exclusions.push(replaces!);
  }
  return { events: read.map(({ event }) => event), skipped: skipped.sort((one, two) => one.line - two.line) };
}
