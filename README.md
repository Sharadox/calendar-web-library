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
# with the interface pieces
pnpm add @sharadox/interface-web-library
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

### Interface pieces

The interface pieces are React 19 client components built on `@sharadox/interface-web-library` (buttons, dialogs,
fields, selects, tabs…) and dressed by its `InterfaceTheme` (`--interface-*` custom properties); each ships its own
CSS module, its defaults in `:where()` so a passed `className` wins. Notifications need the interface's
`ToastProvider` around them.

Generic and unbranded: they take data as properties and call back; the application joins them to the calendar's
logic and its folder client. Every word is in `calendar-words` (American English and European Portuguese), chosen by
`locale` (`"en"` or `"pt"`).

#### Data they draw

- **`occurrence-layout`** type `ViewOccurrence` `{ eventId, folderId, start, end, allDay, recurring, title, color }`:
  one time an event happens, recurrences already expanded. Timed: instants (ISO 8601 with `Z`); all day: dates
  (`yyyy-mm-dd`), the end not included. `color` is any CSS color. Functions: `occurrenceKey(occurrence)`,
  `allDayOnDay(occurrences, date)`, `occurrencesOnDay(occurrences, date, timeZone)` (all-day first, then by start),
  `daySegments(occurrences, date, timeZone)` → `DaySegment[]` (minutes of the day, lanes for overlaps, cut at
  midnight), `instantAt(date, minutes, timeZone)`.
- **`calendar-period`** type `CalendarView` (`"month" | "week" | "day" | "agenda"`), `AGENDA_DAYS` (30),
  `periodDays(view, date, weekStart)`, `periodMove(view, date, direction)`, `periodTitle(view, date, intlLocale,
weekStart)`.
- **`calendar-words`** `CALENDAR_WORDS`, `say(text, locale)`, `intlLocale(locale)` (`en-US`, `pt-PT`); types
  `CalendarLocale`, `CalendarText`.
- **`field-protection`** types `FieldProtection` (`"end-to-end-encrypted" | "not-encrypted"`) and
  `RenderProtection` `(protection, reason?) => ReactNode`: how a form draws each field's protection. Pass
  interface-web-library's `EncryptionBadge`; nothing is drawn without it.

#### Views

- **`calendar-toolbar`** `CalendarToolbar({ locale, view, date, today, weekStart?, onViewChange, onDateChange,
onCreate?, views?, className? })`: Today, Previous, Next, the period's name as the heading (read aloud as it
  changes), the Month, Week, Day and Agenda tabs, and Create Event when `onCreate` is given. Words: Today, Previous,
  Next, View, Month, Week, Day, Agenda, Create Event.
- **`month-view`** `MonthView({ locale, timeZone, date, today, weekStart?, occurrences, maximumShown?, onDaySelect?,
onOccurrenceSelect?, onDateChange?, className? })`: six weeks from `weekStart` (Monday unless told), each day's
  occurrences as chips in their calendar's color (all day filled, timed with their time, "Repeats" read aloud),
  then "+N More" (`maximumShown`, 3); today marked. An ARIA grid: the arrows, Home, End, Page Up and Page Down move
  over the days, Enter or Space (or a press) chooses one (`onDaySelect`); leaving the month calls `onDateChange`.
  Below 560 px of its width, smaller chips without times.
- **`time-grid-view`** `TimeGridView({ locale, timeZone, days, today, now?, occurrences, onOccurrenceSelect?,
onCreate?, minuteStep?, scrollHour?, className? })`, **`week-view`** `WeekView({ date, weekStart?, … })` and
  **`day-view`** `DayView({ date, … })`: an hour grid scrolling on its own (both ways: on a phone the week scrolls
  sideways, the hours and headings staying in place), opened at `scrollHour` (7); an all-day row; overlapping
  occurrences side by side; the current time's line across today (kept up to date every minute unless `now` is
  given). A drag on empty time (snapped to `minuteStep`, 15), or a press (an hour), calls `onCreate({ start, end,
allDay: false })` with instants; a press on a day's all-day row `onCreate({ start, end, allDay: true })` with
  dates. Keyboards create through the toolbar's Create Event. Words: All Day, All-Day Events, Now, Repeats.
- **`agenda-view`** `AgendaView({ locale, timeZone, date, today, days?, occurrences, onOccurrenceSelect?,
className? })`: the coming days (30) with something on them, grouped by day, each occurrence with its time or All
  Day and its color; today marked; "No Events Coming" when empty. Words: Coming Events, No Events Coming (and its
  sentence), Today, All Day, Repeats.

#### The event editor

- **`event-editor`** `EventEditor({ open, locale, event, existing, recurring?, calendars, timeZones?, today?,
weekStart?, onSave, onDelete?, onClose, renderProtection? })`: a dialog with Title, Place, Notes and Guests (marked
  `end-to-end-encrypted`), All Day, Starts, Ends, Time Zone, Repeat and Reminders (marked `not-encrypted`, with
  "Event times stay readable so we can send your reminders."), and Calendar (`not-encrypted`: "The server knows which
  calendar an event is in, never the calendar's name."). `event` is an `EventDraft` `{ title, place, notes, guests:
{ name, email }[], allDay, start, end, timeZone, rule, reminders, folderId }` (the `EventContent` and
  `EventSchedule` shapes, plus the calendar); the editor gives one back to `onSave(draft, scope)`, which answers true
  once saved (false keeps the editor open as typed). Errors show as soon as a value is wrong (an end before the
  start, a missing date or time, a Custom weekly rule without days, a guest's email that isn't one or is already
  listed); Save and Delete show a spinner, then a notification. For an existing repeating event (`recurring`), Save
  and Delete first ask This Event or All Events (`scope` `"this"` or `"all"`, null otherwise). Each opening starts
  again from `event`.
- **`repeat-rule`** `repeatRule(choice, startDate)` → an RRULE value or null; `repeatChoice(rule, startDate)` → the
  Repeat field's `RepeatChoice` (`preset`: `none`, `daily`, `weekly` (on the start's day), `monthly`, `yearly`,
  `weekdays`, `custom` with `interval`, `frequency` and `days`, or `kept`: a rule the field can't show, such as one
  with COUNT or UNTIL from an import, saved back unchanged); `weekdayCode(date)`, `REPEAT_WEEKDAYS`.
- **`reminder-offset`** `REMINDER_OFFSETS` (seconds: at the start, 5, 10, 15, 30 minutes, 1 and 2 hours, 1 and 2
  days, a week), `reminderText(seconds, locale)`, `nextReminder(used)`.
- **`time-zone-select`** `TimeZoneSelect({ locale, label, value, onChange, timeZones?, at?, disabled?, className?
})`: the interface's own select of time zones with their offsets, under a search field narrowing them as a name is
  typed; the chosen zone always stays offered.
