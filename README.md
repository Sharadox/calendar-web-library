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

- `parseIcs(text, { timeZone }): { events: { content: EventContent; schedule: EventSchedule }[]; skipped: { reason: IcsSkipReason; line: number }[] }`.
  Reads Google Calendar and Proton Calendar exports (and others): unfolded lines, escapes; DTSTART with DTEND,
  DURATION or neither; dates (all-day), UTC, TZID (IANA, Windows names, path-like TZIDs) and floating times (in the
  file's `X-WR-TIMEZONE`, else `timeZone`); RRULE; EXDATE; RECURRENCE-ID overrides become their own events (their
  `uid` is `<UID>/<original start>`), the original occurrence excluded from the repeating event; DISPLAY and EMAIL
  VALARMs (relative, end-related or absolute TRIGGER) as reminders; SUMMARY, DESCRIPTION, LOCATION; ORGANIZER and
  ATTENDEE as guests; UID. VTIMEZONE is ignored. A cancelled, repeated (the same UID and RECURRENCE-ID) or
  unreadable event is skipped with its reason and the line its VEVENT began on: it never throws for one bad event.
- `type IcsSkipReason`, a fixed identifier for an interface to translate (never text): `unterminated` (END:VEVENT
  missing), `cancelled`, `missing-start` (no DTSTART), `unknown-time-zone`, `unsupported-rule` (an RRULE it can't
  read or expand, such as HOURLY), `duplicate` (a UID already read in the file), `invalid` (anything else unreadable:
  a date, a duration, an end before its start). `ICS_SKIP_REASONS` lists them all.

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

### The calendar client

#### `calendar-client`

- `createCalendarClient({ folderClient, productId, timeZone?, pageSize? }): CalendarClient`, built on
  [`@sharadox/end-to-end-encryption-web-library/folder-client`](https://github.com/Sharadox/end-to-end-encryption-web-library)
  (so it runs the same in a browser, in Node, for agents and later on mobile). Content is encrypted by the folder
  client; the schedule goes beside it as `readable` and is checked again when read back (it isn't signed). Methods:
  - `calendarList(): Calendar[]` (folders whose metadata is a calendar's; each `Calendar` carries folder-client's
    `default`, true only on the caller's own default), `calendarCreate(metadata, { default? }): id` (with
    `default: true` the account's default calendar, at most one: another is refused with a `FolderApiError` of
    status 409 and reason `default-exists`), `calendarRename(folderId, metadata)`, `calendarDelete(folderId)`;
  - `calendarRotate(folderId)`: a calendar whose `rotation` is pending (a member's account or Access was deleted:
    encrypted-folder-web-library's migration `0004-member-delete-rotation`) gets its new key, given by a member who
    may share (`permission.share`; folder-client's `folderRotate`); a 409 conflict when nothing is pending. Until
    then the folder server refuses creating, writing and moving events into it with a 409 (reason `rotation` from
    encrypted-folder-web-library 0.7; `conflict` from older servers, and for a stale generation), which the client
    throws marked `rotation`: `"renew"` when this account may share the calendar, `"wait"` when it can't
    (`CalendarRotationRefusal`; `failureWords` says each). A `rotation` reason is marked from the calendars already
    read here (read again only when unknown); a `conflict` reads the calendars again and is marked only if one now
    waits. Reading, deleting and restoring go on;
  - `calendarPersonalEnsure({ metadata }): Calendar`: the account's default ("Personal") calendar, made with
    `metadata` on the first visit and returned as it is afterwards; made only once even when two tabs or devices ask
    at the same time (the one refused with `default-exists` reads the list again and returns the default). Any other
    refusal is thrown; a TypeError when the default folder isn't a calendar;
  - `calendarSharerRead(calendar): CalendarSharer` (`{ identifier, fingerprint }`): who invited this account to a
    calendar, for `CalendarInvitationDialog`. Each `Calendar` carries folder-client's `inviter`
    `{ signingPublicKey, fingerprint, memberId? }`, the signer of this account's own key wrap, already
    signature-checked; the member is found by `memberId`, or by `signingPublicKey` when it is missing, and the
    fingerprint is always the inviter's (a member with Share may invite, not only the owner). A TypeError when no
    member holds the inviter's key;
  - `eventUnverifiedRead(): { id, folderId }[]`: the events the last `eventList` found failing their check (signed by
    no member's key, or a ciphertext that doesn't open; deleted ones left out). They are never shown and never close
    their calendar; an event a member wrote before their account was deleted still opens (their public keys stay with
    the calendar as an anonymous former member).
  - `eventList({ from, to, folderIds? }): CalendarEventItem[]` (events touching the range, from every accepted
    calendar unless told, trash left out; expand them with `listOccurrences`; a `folderIds` entry that isn't one of
    the account's calendars, like another product's folder, is refused with a TypeError), `eventRead(eventId)`,
    `eventCreate(folderId, content, schedule): id`, `eventWrite(eventId, content, schedule)`,
    `eventMove(eventId, folderId)`, `eventDelete(eventId)`, `eventRestore(eventId)`;
  - `icsImport(folderId, text): { created, duplicates, skipped }` (events whose UID is already in the folder are
    counted, not imported again; `skipped` is ics-parse's, with its `IcsSkipReason` identifiers), `icsExport(folderId): string` (PRODID `productId`, the calendar's name; a folder that isn't a calendar is refused).
    Only folders whose decrypted metadata is calendar-shaped (`calendarMetadataSchema`) count as calendars, owned or
    pending: a second line of defense beside each product's own folder server and schema.
- `type CalendarEventItem = { id; folderId; content: EventContent; schedule: EventSchedule; deleted }`.

```ts
const calendar = createCalendarClient({ folderClient, productId: "-//Example//Calendar//EN" });
const personal = await calendar.calendarPersonalEnsure({
  metadata: { name: "Personal", color: "#3366ff", description: "" },
});
const work = await calendar.calendarCreate({ name: "Work", color: "#3366ff", description: "" });
await calendar.eventCreate(work, content, schedule);
const occurrences = listOccurrences(
  (await calendar.eventList({ from, to })).map((event) => ({
    eventId: event.id,
    folderId: event.folderId,
    title: event.content.title,
    color,
    schedule: event.schedule,
  })),
  { from, to, timeZone },
);
```

### Server pieces (any schema)

They sit beside [`@sharadox/encrypted-folder-web-library`](https://github.com/Sharadox/encrypted-folder-web-library)'s
tables, in the product's schema (`calendar`). Every row references `item (id) on delete cascade`, has a UUIDv7 id
and the audit columns (the actor is the `<schema>.actor` setting, as the folder library sets it).

| Table                        | Columns                                                                               |
| ---------------------------- | ------------------------------------------------------------------------------------- |
| `event_time`                 | `item_id` (unique), `starts_at`, `ends_at`, `time_zone` (all-day: dates at 00:00 UTC) |
| `event_all_day`              | `item_id` (unique): presence                                                          |
| `event_recurrence`           | `item_id` (unique), `rule`                                                            |
| `event_recurrence_end`       | `item_id` (unique), `ends_at`: the last occurrence's end; absent: forever             |
| `event_recurrence_exclusion` | `item_id`, `excluded_at` (unique pair)                                                |
| `event_reminder`             | `item_id`, `offset_seconds` (unique pair)                                             |
| `event_reminder_sent`        | `event_reminder_id`, `occurrence_starts_at` (unique pair)                             |
| `event_reminder_delivery`    | `event_reminder_id`, `occurrence_starts_at`, `account_id` (unique): who got it        |

Migration `0003-event-reminder-channel` adds the channels (presence tables, `createTypeTable`):

| Table                                                                                                      | Columns                                                                                                                                                                                            |
| ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `event_reminder_contact`, `event_reminder_application`, `event_reminder_device`                            | `event_reminder_id` (unique): the reminder goes by that channel; at least one per reminder, checked at commit; reminders made before got `contact`                                                 |
| `event_reminder_default_contact`, `event_reminder_default_application`, `event_reminder_default_device`    | `account_id` (unique, `accountTable`): the account's default for new reminders; none: Contact Communication only                                                                                   |
| `event_reminder_delivery_contact`, `event_reminder_delivery_application`, `event_reminder_delivery_device` | `event_reminder_delivery_id` (unique): the channel that delivery was made by; at least one per delivery; deliveries made before got `contact`                                                      |
| `device_subscription`                                                                                      | `account_id`, `endpoint_ciphertext`, `endpoint_index` (unique blind index), `p256dh_ciphertext`, `auth_ciphertext`, `label_ciphertext`: a device's Web Push subscription, Encrypted on Our Servers |

#### `event-migration`, `event-migrate`

- `createEventMigrations({ schema, actorTable?, accountTable? }): Migration[]`, `EVENT_MIGRATION_TABLE` (`event_migration`),
  `EVENT_TABLES`.
- `migrateEvent(database, { schema, actorTable?, accountTable? }): string[]`: run after the folder library's `migrateFolder`.

#### `calendar-readable`

- `calendarReadable: FolderReadableHook`: give it as `FolderContext.readable`. `check` is `isEventSchedule`; `write`
  replaces the item's schedule rows inside the item's transaction (reminders that stay keep their sent records);
  `read` gives the schedules back for item reads.

#### `event-schedule-store`

- `writeEventSchedule(database, itemId, schedule)`, `readEventSchedules(database, itemIds): Map<itemId, EventSchedule>`.
- `readEventRange(database, { folderIds, from, to }): { itemId, folderId, schedule }[]`: the events that may touch
  the range (a superset, for `listOccurrences`), trash left out. The site checks membership of the folders first.

#### `reminder-due`, `reminder-sent`, `reminder-delivery`

- `listDueReminders(database, { from, to, limit? }): DueReminder[]`: each reminder due in [`from`, `to`) not yet
  marked sent: `{ eventReminderId, itemId, folderId, occurrenceStartsAt, remindAt, offsetSeconds, timeZone, allDay, accountIds, members }`
  (the folder's accepted member accounts), so a site can send "You have an event at 14:00" without the title. No
  email is sent here: that's the site's job.
- `markReminderSent(database, { eventReminderId, occurrenceStartsAt }): boolean`: true when this call marked it;
  mark first and send only on true.
- `markReminderDelivered(database, { eventReminderId, occurrenceStartsAt, accountId }): boolean` and
  `listReminderDeliveries(database, { eventReminderId, occurrenceStartsAt }): Set<accountId>`: record each member
  once their message is accepted, and skip those already done, so a retry after a failure part way through the
  members sends only to those still waiting. The rows go with the item and with the account (`accountTable`,
  `account.account` by default).

#### `reminder-channel`, `reminder-default`

Each member chooses how a reminder reaches them, by any mix of three channels (`ReminderChannel`): `contact`, Contact
Communication (an email to their Contacts, the only way before channels); `application`, Application Communication
(the account system's Communications, in the bell); `device`, Device Notification (Web Push to the devices they
allowed). A member who chose nothing for a reminder gets their own default, else Contact Communication. Channels are
Not Encrypted: the server reads them to send.

- `REMINDER_CHANNELS` (`["contact", "application", "device"]`, the order they're always listed in) and
  `checkReminderChannels(channels): ReminderChannel[]` (each known, once, in that order; throws for none at all).
- `setReminderChannels(database, { itemId, offsetSeconds, accountId, channels }): boolean` (false: no such
  reminder; an empty choice throws) and `clearReminderChannels(database, { itemId, offsetSeconds, accountId }):
boolean` (back to the default). The site checks the caller is that member first.
- `readReminderChannels(database, { itemIds, accountId }): Map<itemId, { offsetSeconds, channels, own }[]>`: the
  member's effective channels, `own` when they chose them.
- `readMemberReminderChannels(database, { eventReminderIds, accountIds }): Map<eventReminderId, Map<accountId, channels>>`:
  every member's effective channels at once.
- `setReminderDefault(database, accountId, channels)` and `readReminderDefault(database, accountId): ReminderChannel[]`
  (`["contact"]` until the account chooses); `readDefaultsByAccount(database, accountIds)` for many.
- `listDueReminders` gives `members: { accountId, channels }[]` (in `accountIds`' order); `markReminderDelivered`
  and `listReminderDeliveries` take a `channel` (`contact` when left out, so today's calls still work), so a retry
  never repeats a channel for a member.
- Building blocks: `writeChannelRows`, `inTransaction`.

#### `device-subscription`

Each takes `{ keyring, schema? }` (field-encryption-web-library's `FieldKeyring`; `calendar` by default): the
endpoint, keys and label are Encrypted on Our Servers, in the columns `deviceSubscriptionColumns(schema)` names
(`<schema>.device_subscription.endpoint`, `.p256dh`, `.auth`, `.label`).

- `addDeviceSubscription(database, context, { accountId, endpoint, p256dh, auth, label }): string` (the id): an https
  endpoint, `p256dh` and `auth` base64url as `PushSubscription.toJSON()` gives them, a label of 1 to 100 characters.
  The same endpoint again updates its row (and moves it to the account that gave it last). A refusal names the
  fields, never the values.
- `listDeviceSubscriptions(database, context, accountId): { id, label, createdAt }[]`, oldest first: never the keys.
- `readDevicePushSubscriptions(database, context, accountId): { id, endpoint, p256dh, auth }[]`: for a Web Push
  sender, server only.
- `deleteDeviceSubscription(database, { accountId, id }): boolean` (only the account's own) and
  `deleteDeviceSubscriptionByEndpoint(database, context, endpoint): boolean` (for a push answer of 404 or 410).

#### `event-database`, `test-event-database`

- `EventDatabase`: the tables above (and the folder tables read) for Kysely.
- `createTestEventDatabase({ schema? })`: PGlite with the folder and event tables, and helpers (`createFolder`,
  `addMember`, `addAccessMember`, `createItem`, `trashItem`, `setActor`) for tests. Needs `@electric-sql/pglite`.

### Interface pieces

The interface pieces are React 19 client components built on `@sharadox/interface-web-library` (buttons, dialogs,
fields, selects, tabs…) and dressed by its `InterfaceTheme` (`--interface-*` custom properties); each ships its own
CSS module, its defaults in `:where()` so a passed `className` wins. Notifications need the interface's
`ToastProvider` around them.

Generic and unbranded: they take data as properties and call back; the application joins them to the calendar's
logic and its folder client. Every word is in `calendar-words` (American English and European Portuguese), chosen by
`locale` (`"en"` or `"pt"`).

#### Data they draw

- The views take the core's **`Occurrence`** (`occurrence/type`) `{ eventId, folderId, start, end, allDay, recurring,
title, color }`, as `listOccurrences` answers it: one time an event happens, recurrences already expanded. Timed:
  instants (ISO 8601 with `Z`); all day: dates (`yyyy-mm-dd`), the end not included. `color` is any CSS color.
- **`occurrence-layout`** places them. Functions: `occurrenceKey(occurrence)`,
  `allDayOnDay(occurrences, date)`, `occurrencesOnDay(occurrences, date, timeZone)` (all-day first, then by start),
  `daySegments(occurrences, date, timeZone)` → `DaySegment[]` (minutes of the day, lanes for overlaps, cut at
  midnight), `instantAt(date, minutes, timeZone)`.
- **`calendar-period`** type `CalendarView` (`"month" | "week" | "day" | "agenda"`), `AGENDA_DAYS` (30),
  `periodDays(view, date, weekStart)`, `periodMove(view, date, direction)`, `periodTitle(view, date, intlLocale,
weekStart)`.
- **`failure-words`** `failureWords(error)`: the words for a change that failed. A thrown error carrying the account
  system's `refusal` (end-to-end-encryption-web-library 0.4's `FolderApiError`: `prohibition`, `authorization`,
  `authentication`, `closed`) gets its own words (`CALENDAR_WORDS.common.refused`), anything else "That didn't work".
  A 409 marked `rotation` by the calendar client (`renew` or `wait`) gets `CALENDAR_WORDS.rotation.refused`'s.
  Every dialog uses it for a change callback that rejects: a site rejects with the error to have it said.
- **`calendar-words`** `CALENDAR_WORDS`, `say(text, locale)`, `intlLocale(locale)` (`en-US`, `pt-PT`); types
  `CalendarLocale`, `CalendarText`.
- **Encryption badges**: every field that holds the person's data carries interface-web-library's
  `EncryptionBadge` (compact, beside the field): `end-to-end` for an event's title, place, notes and guests and for a
  calendar's name, color and description; `none` with its reason for an event's times, time zone, repeat rule,
  reminders and calendar. Their words are interface-web-library's `ENCRYPTION_BADGE_WORDS` in the reader's language,
  or the caller's (`encryptionWords`). (Until interface-web-library 0.7.0 is released, this library pins its development build
  `0.7.0-development.131` and icon-web-library `0.10.0-development.99`.)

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
  dates. By keyboard (with `onCreate`), each day's hours are slots, one in the tab order (today's, else the first
  day's, at `scrollHour`; roving focus, like the month grid): the arrows move between hours and days, Home and End go
  to the day's first and last hour, Enter or Space create an hour there; each slot's name says so ("Monday, July 5,
  2027, 9 AM. Press Enter or Space to create an hour-long event."). Words: All Day, All-Day Events, Now, Repeats,
  and the slots' names.
- **`agenda-view`** `AgendaView({ locale, timeZone, date, today, days?, occurrences, onOccurrenceSelect?,
className? })`: the coming days (30) with something on them, grouped by day, each occurrence with its time or All
  Day and its color; today marked; "No Events Coming" when empty. Words: Coming Events, No Events Coming (and its
  sentence), Today, All Day, Repeats.

#### The event editor

- **`event-editor`** `EventEditor({ open, locale, event, existing, recurring?, calendars, timeZones?, today?,
weekStart?, onSave, onDelete?, onClose, readOnly?, notice?, renderReminder?, encryptionWords? })`: a dialog with Title, Place, Notes and Guests (badge
  `end-to-end`), All Day, Starts, Ends, Time Zone and Repeat (badge `none`, with "Event times stay readable so we can
  send your reminders."), Reminders (`none`, with its own reason: "Reminder emails show only the time, never the
  event."), and Calendar (`none`: "The server knows which calendar an event is in, never the
  calendar's name."). `event` is an `EventDraft` `{ title, place, notes, guests:
{ name, email }[], allDay, start, end, timeZone, rule, reminders, folderId }` (the `EventContent` and
  `EventSchedule` shapes, plus the calendar); the editor gives one back to `onSave(draft, scope)`, which answers true
  once saved (false keeps the editor open as typed). Errors show as soon as a value is wrong (an end before the
  start, a missing date or time, a Custom weekly rule without days, a guest's email that isn't one or is already
  listed); Save and Delete show a spinner, then a notification. `readOnly` shows the event without letting it change (every field, Save and Delete disabled; Cancel closes), with `notice` (a node, such as `CalendarRotationNotice`) above it. `renderReminder(offsetSeconds, index)` shows a node under each reminder row, for existing and new reminders alike (Sharadox Calendar's per-reminder channels); nothing unless given. For an existing repeating event (`recurring`), Save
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
  typed; the chosen zone always stays offered. By keyboard: Enter in the search takes the first zone found (never
  sending the form around it), Escape empties it (and stops there, so the editor stays open), and the select moves
  with the arrows, Home, End and a letter, and chooses with Enter. (interface-web-library's `Select` can't be searched
  itself, hence the field above it.)

#### Calendars, sharing, import and the locked state

- **`calendar-list`** `CalendarList({ locale, calendars, onVisibleChange, onAdd, onRename, onColor, onShare,
onExport, onDelete, onAccept?, className? })`: the side panel, a card "Calendars" with Add Calendar; each
  `CalendarListItem` `{ id, name, color, visible, shared?, pending?, sharer?, canShare?, canDelete? }` with a box drawn like
  the interface's checkboxes, filled in its color, that shows or hides its events at once (`onVisibleChange(id,
visible)` answering false flips it back, with a notification), its state (Shared, Invitation Pending) and a menu of
  what this account may do: Rename, Color, Share (with `canShare`), Export, Delete (with `canDelete`), Accept
  Invitation (pending, with `onAccept`), which opens `CalendarInvitationDialog` with the item's `sharer` (null or
  left out: it waits for it); its Accept calls `onAccept(id)`, answering true once accepted.
- **`calendar-invitation-dialog`** `CalendarInvitationDialog({ open, locale, calendarName, sharer, onAccept, onClose
})`: before accepting a shared calendar, who shared it (`CalendarSharer` `{ identifier, name?, fingerprint }`: their
  Name and Identifier) and their fingerprint (8 groups of 4, with a copy button), with "Compare it with the
  fingerprint … reads you from their Account Settings. If it differs, don't accept…"; Cancel and Accept (a spinner,
  then "Invitation accepted." or the failure). While `sharer` is null its place shows a skeleton and Accept can't be
  pressed. Where the sharer comes from: the calendar client's `calendarSharerRead(calendar)`, which finds the member
  who invited this account (the calendar's `inviter`, from the signer of this account's own key to it) and gives the
  inviter's fingerprint. That may be any member with Share, not only the owner, so never show the owner instead; add
  the Name, if any, from the application's own accounts.
- **`calendar-form-dialog`** `CalendarFormDialog({ open, locale, mode, value?, onSave, onClose, encryptionWords? })`:
  Add Calendar or Edit Calendar: Name (required, said at once), Color (swatches read aloud by name, `CALENDAR_COLORS`;
  a color an import brought is kept as "Its Own Color") and Description, each with its `end-to-end` badge;
  `onSave(details)` answers true once saved. Type `CalendarDetails` `{ name, color, description }`.
- **`calendar-color`** `CALENDAR_COLORS` (blue, green, red, orange, purple, teal, pink, gray: each 4.5 to 1 with white
  words) and `colorName(value, locale)`.
- **`calendar-delete-dialog`** `CalendarDeleteDialog({ open, locale, name, onDelete, onClose })`: asks first, saying
  every event goes with the calendar for everyone it is shared with.
- **`calendar-share-dialog`** `CalendarShareDialog({ open, locale, calendarName, members, canShare, onFind, onShare,
onMemberSet, onMemberRemove, onClose })`: Find an Account by Identifier (never by email): `onFind(identifier)`
  gives a `ShareAccount` `{ identifier, name?, fingerprint }` or null ("No account has that Identifier."); its
  fingerprint to compare, the permissions (Read always on; Write, Delete, Share), the warning "They'll be able to
  read everything in this calendar." and Share (`onShare(account, permissions)`). Then Members: each `CalendarMember`
  `{ id, identifier, name?, fingerprint, owner, pending, you?, permissions }` with its fingerprint, Owner, You and
  Invitation Pending, its permissions changed at once (`onMemberSet`, back if refused) and Remove, which first
  explains the key's rotation, then takes the member away at once (`onMemberRemove`, back if refused). Without
  `canShare`, only the members show, read-only.
- **`fingerprint-text`** `FingerprintText({ locale, fingerprint, label, className? })`: a fingerprint's 8 groups of
  4, laid out to compare, with a copy button.
- **`calendar-import-dialog`** `CalendarImportDialog({ open, locale, calendars, defaultCalendarId?, onImport, onClose
})`: choose an .ics file (checked at once), pick the calendar, Import (`onImport(file, calendarId)` answering an
  `ImportSummary` `{ imported, skipped: { reason, line }[] }`, ics-parse's, or null), then the summary: imported, and
  each skipped event's line and reason, every `IcsSkipReason` translated (never shown raw).
- **`calendar-rotation-notice`** `CalendarRotationNotice({ locale, calendar: { name, color }, onRenew?, className? })`:
  the card a calendar shows while it waits for a new key (`Calendar.rotation`). With `onRenew` (for a member who may
  share: `calendarRotate`, then the calendars read again) it says "Someone Left This Folder" with Renew Key, a
  spinner on the button while it runs and a notification of the result (a refusal said by `failureWords`); without
  it, "Waiting for a New Key" (reads go on; the site disables every write to that calendar, and gives the
  `EventEditor` `readOnly` with this card as its `notice`).
- **`event-unverified-notice`** `EventUnverifiedNotice({ locale, calendar: { name, color }, count, className? })`: the
  card for a calendar's events that failed their check (signed by no member's key, or a ciphertext that doesn't open),
  "1 Event Can't Be Verified" / "N Events Can't Be Verified", never anything about them; the calendar client's
  `eventUnverifiedRead()` gives them (`{ id, folderId }[]`, from the last `eventList`), so the rest of the calendar opens.
- **`calendar-locked`** `CalendarLocked({ locale, onPasskeyUnlock?, onRecoveryPhraseUse, pending?, className? })`:
  "Your Data Is Locked", why, and the two ways to open it (Unlock With a Passkey, Use Your Recovery Phrase), passed
  in: the unlock itself is the encryption library's.
