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
