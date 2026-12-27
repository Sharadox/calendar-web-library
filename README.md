# @sharadox/calendar-web-library

End-to-end encrypted calendars: events, recurrence (RFC 5545), time zones, reminders, ICS import and export, and the calendar's views and editor.

An event's title, notes, place and guests are its item's content, end-to-end encrypted by
[`@sharadox/end-to-end-encryption-web-library`](https://github.com/Sharadox/end-to-end-encryption-web-library)'s
folder client. Its schedule (times, time zone, all-day, recurrence rule, exclusions, reminders) stays readable to the
server, so reminders can be sent: an interface marks it Not Encrypted. Each calendar is a Folder, whose encrypted
metadata is `{ name, color, description }`. Generic and unbranded: any product can use it.

## Install

```sh
pnpm add @sharadox/calendar-web-library
```

Node 26 or later on servers; any current browser.

## API

Every module is imported by its path: `@sharadox/calendar-web-library/<module>`, its types from
`@sharadox/calendar-web-library/<module>/type`.

### Events and calendars

#### `event-content`

- `type EventContent = { version: 1; title: string; notes: string; place: string; guests: { name: string; email: string }[]; uid: string }`:
  the encrypted part of an event (every string may be empty, never absent; `uid` is the ICS UID, kept for re-imports).
- `EVENT_CONTENT_VERSION`: `1`.
- `eventContentSchema`: the zod schema of `EventContent`.

```ts
const content = eventContentSchema.parse(item.content);
```

#### `event-schedule`

- `type EventSchedule = { start: string; end: string; timeZone: string; allDay: boolean; rule: string | null; exclusions: string[]; reminders: number[] }`:
  the readable part. A timed event's `start`, `end` and `exclusions` are UTC instants (`2027-01-04T10:00:00Z`); an
  all-day event's are plain dates (`2027-04-25`), `end` exclusive. `rule` is an RRULE value without `RRULE:`;
  `reminders` are seconds before the start (negative: after).
- `eventScheduleSchema`: the zod schema (the times' form for the kind, end not before start, a known IANA zone, at
  most 20 distinct reminders within a year, at most 1 000 exclusions).
- `isInstant(text)`, `isAllDayDate(text)`, `isTimeZone(timeZone)`: the form checks it uses.

#### `occurrence`

- `type Occurrence = { eventId: string; folderId: string; start: string; end: string; allDay: boolean; recurring: boolean; title: string; color: string }`:
  one time an event happens, as the views draw it.
- `occurrenceSchema`: its zod schema.

#### `calendar-metadata`

- `type CalendarMetadata = { name: string; color: string; description: string }`: a calendar's Folder metadata.
- `calendarMetadataSchema`: its zod schema (a name and a color required).

### Time zones and recurrence

Dates and times are computed with [Temporal](https://tc39.es/proposal-temporal/): the platform's own where there is
one (Node 26, current browsers), [`temporal-polyfill`](https://github.com/fullcalendar/temporal-polyfill) elsewhere.
A recurrence is expanded in the event's own time zone and wall time, so a 09:00 meeting stays at 09:00 when the
clocks change (a time the clocks skip moves forward by the jump; a time they repeat is its first). The RFC 5545
examples are its test vectors. (`@sharadox/time-web-library` was checked first: it reads zones to the minute and
takes the later of a repeated time, which RFC 5545 doesn't, so Temporal is used directly.)

#### `temporal`

- `Temporal`: native or the polyfill. `chooseTemporal(scope)`: the choice, for tests.

#### `recurrence-parse`, `recurrence-format`, `recurrence-error`

- `parseRecurrence(text): RecurrenceRule`: reads an RRULE value. Supported: FREQ DAILY, WEEKLY, MONTHLY, YEARLY;
  INTERVAL; COUNT (at most `COUNT_MAXIMUM`, 10 000) or UNTIL (a UTC time, a floating time or a date); BYDAY (ordinals
  such as `2MO` and `-1FR` in MONTHLY and YEARLY rules); BYMONTHDAY (negatives from the month's end; not in WEEKLY);
  BYMONTH; BYSETPOS (with another BY part); WKST. Anything else (HOURLY and finer, BYWEEKNO, BYYEARDAY, BYHOUR…)
  throws `RecurrenceError` with the reason.
- `formatRecurrence(rule): string`: writes it back in one canonical order, defaults left out.
- `type RecurrenceRule = { frequency; interval; count; until: { kind: "instant" | "floating" | "date"; value } | null; byDay: { weekday; ordinal }[]; byMonthDay; byMonth; bySetPosition; weekStart }`; `WEEKDAYS`.

#### `recurrence-expand`

- `expandRecurrence(schedule, { from?, to?, limit? }): { start: string; end: string }[]`: the occurrences touching
  [`from`, `to`) in the schedule's own form (instants, or dates for all-day events), in order, at most `limit`
  (`OCCURRENCE_LIMIT`, 10 000). The start is always the first occurrence; COUNT and UNTIL apply before the
  exclusions; each occurrence lasts as long as the first. Nothing past year 9999.

#### `recurrence-end`

- `findRecurrenceEnd(schedule): string | null`: when the last occurrence ends (for range queries); null when the
  event repeats forever, or until more than a hundred years after its start.

#### `occurrence-list`

- `listOccurrences(events, { from, to, timeZone, limit? }): Occurrence[]`: every occurrence of
  `{ eventId, folderId, title, color, schedule }[]` in [`from`, `to`) (UTC instants), sorted by start, all-day
  events on the viewer's own days in `timeZone`, at most `limit` (the earliest kept). This is what a site gives the
  views.

#### `event-schedule-check`

- `checkEventSchedule(value): EventSchedule`: the shape and the rule's grammar; throws otherwise.
  `isEventSchedule(value): boolean`.

### ICS import and export (RFC 5545)

#### `ics-parse`

- `parseIcs(text, { timeZone }): { events: { content: EventContent; schedule: EventSchedule }[]; skipped: { reason: string; line: number }[] }`.
  Reads Google Calendar and Proton Calendar exports (and others): unfolded lines, escapes; DTSTART with DTEND,
  DURATION or neither; dates (all-day), UTC, TZID (IANA, Windows names, path-like TZIDs) and floating times (in the
  file's `X-WR-TIMEZONE`, else `timeZone`); RRULE; EXDATE; RECURRENCE-ID overrides become their own events (their
  `uid` is `<UID>/<original start>`), the original occurrence excluded from the repeating event; DISPLAY and EMAIL
  VALARMs (relative, end-related or absolute TRIGGER) as reminders; SUMMARY, DESCRIPTION, LOCATION; ORGANIZER and
  ATTENDEE as guests; UID. VTIMEZONE is ignored. A cancelled or unreadable event is skipped with its reason and the
  line its VEVENT began on: it never throws for one bad event.

```ts
const { events, skipped } = parseIcs(text, { timeZone: "Europe/Lisbon" });
```

#### `ics-format`

- `formatIcs(events, { productId, name?, stamp? }): string`: a VCALENDAR with the caller's PRODID, `X-WR-CALNAME`
  when named, `X-WR-TIMEZONE` (the zone most events use), a VTIMEZONE for each zone used, every timed event in its
  zone's wall time (TZID), all-day events in dates, RRULE (UNTIL in UTC), EXDATE, guests as ATTENDEE, reminders as
  DISPLAY VALARMs, the content's UID (else the event's `id`). Lines folded to 75 octets, CRLF endings. What it writes,
  `parseIcs` reads back the same.

#### `ics-line`, `ics-duration`, `time-zone-resolve`

- `readIcsLines(text)`, `unescapeIcsText(value)`, `escapeIcsText(text)`, `foldIcsLine(line)`: the line level.
- `parseIcsDuration(text): number | null` (signed seconds), `formatIcsDuration(seconds)`.
- `resolveTimeZone(tzid): string | null`; `WINDOWS_TIME_ZONES`.
