# Changelog

What changed in each version of `@sharadox/calendar-web-library`, newest first.

## 0.8.1

Documentation from its JSDoc: documentation.json, llms.txt and a short README, written by documentation-generate; a shorter agent guide.

## 0.8.0

An event that fails its check never closes its calendar: it is left out of eventList and given by eventUnverifiedRead, shown by the new EventUnverifiedNotice as "N Events Can't Be Verified". Events of a member whose account was deleted still open (end-to-end-encryption-web-library 0.6, encrypted-folder-web-library 0.8); a sharer whose account was deleted can't be named.

## 0.7.3

EventEditor renderReminder(offsetSeconds, index): a site's own content under each reminder row, for existing and new reminders (Sharadox Calendar's per-reminder channels); nothing unless given. Each row is now a data-reminder group holding the select, Remove and that content.

## 0.7.2

encrypted-folder-web-library 0.7.0-development.44: a write while a calendar waits for its key answers 409 rotation, marked renew or wait from the calendar already read here (read again only when unknown); conflict keeps the read again.

## 0.7.1

encrypted-folder-web-library 0.6.1-development.41, which pins end-to-end-encryption-web-library 0.5.0-development.28 itself: the scoped override is gone.

## 0.7.0

Folder key rotation: calendarRotate gives a calendar its new key once a member's account or Access was deleted; writes refused meanwhile are marked rotation (renew or wait) and said by failureWords; CalendarRotationNotice (Someone Left This Folder with Renew Key, or Waiting for a New Key); EventEditor readOnly and notice. encrypted-folder-web-library 0.6.0 and end-to-end-encryption-web-library 0.5.0.

## 0.6.0

Reminder channels per member: each member chooses how a reminder reaches them (setReminderChannels and clearReminderChannels with accountId; readReminderChannels({ itemIds, accountId }) gives the effective channels and whether they are the member's own); a member with no choice gets their account default, else Contact Communication. listDueReminders gives members: { accountId, channels }[] (readMemberReminderChannels); writeEventSchedule no longer copies a default. Migration 0003-event-reminder-channel amended in place before any database ran it: event_reminder_contact/_application/_device key on (event_reminder_id, account_id), with no at-least-one check and no backfill.

## 0.5.0

Reminder channels: each reminder reaches people by any mix of Contact Communication, Application Communication and Device Notification (reminder-channel), an account's default for new reminders (reminder-default, Contact Communication only until chosen), Web Push device subscriptions Encrypted on Our Servers (device-subscription), and per-channel delivery claims so a retry never repeats a channel (migration 0003-event-reminder-channel; existing reminders and deliveries keep the contact channel).

## 0.4.3

failure-words: failureWords(error) says the account system's refusal (prohibition, authorization, authentication, closed) carried by a rejected change, in English and Portuguese (CALENDAR_WORDS.common.refused); every dialog uses it when its change callback rejects, the generic words otherwise. Pins encrypted-folder-web-library 0.5.0-may-enforce.33 and end-to-end-encryption-web-library 0.4.0-may-enforce.24 (FolderApiError's refusal), one copy each.

## 0.4.2

Pins encrypted-folder-web-library 0.5.0 (the site's own authorization of every folder route through may()), so a site has one copy of it. Nothing else changed.

## 0.4.1

Uses encrypted-folder-web-library 0.4.0-development.27 (its maintenance-answer, for the products' one daily maintenance route).

## 0.4.0

Records each member's reminder delivery (event_reminder_delivery, markReminderDelivered, listReminderDeliveries), so a retry after a failure part way through the members sends only to those still waiting.

## 0.3.9

A folder that isn't a calendar (another product's, like a Credentials vault, owned or a pending invitation) is never treated as one: calendarList leaves it out as before, and eventList with its id in folderIds or icsExport on it is now refused with a TypeError instead of reading its items as events.

## 0.3.8

The calendar client makes the account's Personal calendar once: calendarPersonalEnsure({ metadata }) returns the account's default calendar, creating it on the first visit with default: true, and when two tabs ask at the same time the one refused with 409 default-exists reads the list again and returns the same calendar. calendarCreate(metadata, { default? }) and Calendar.default come from end-to-end-encryption-web-library 0.3.0-development.17 and encrypted-folder-web-library 0.3.0-development.19 (migration 0003-folder-default), now pinned.

## 0.3.7

Pins interface-web-library 0.7.1-development.134, the build account-web-library 0.36 uses, so a site carries one copy.

## 0.3.6

Pins encrypted-folder-web-library 0.2.1, whose migration deletes a folder with its owner's account; a test guards that deleting the owning account takes the calendar's events and their readable times with it.

## 0.3.5

The event editor's Reminders field has its own Not Encrypted reason: reminder emails show only the time, never the event.

## 0.3.4

The calendar client's calendarSharerRead(calendar) names who invited this account to a calendar (the member who signed its key, any member with Share, not only the owner) with the inviter's fingerprint; Calendar carries folder-client's inviter (end-to-end-encryption-web-library 0.2.0-development.14). The README no longer says to show the owner.

## 0.3.3

One occurrence type: the views take the core's Occurrence, so listOccurrences' output goes straight in (the interface's ViewOccurrence is gone). ICS skip reasons are fixed identifiers (IcsSkipReason: unterminated, cancelled, missing-start, unknown-time-zone, unsupported-rule, duplicate, invalid; ICS_SKIP_REASONS), a UID repeated in a file is skipped as duplicate, and the import dialog translates every one. Accept Invitation opens CalendarInvitationDialog, which shows who shared the calendar and their fingerprint to compare before Accept (CalendarListItem.sharer; onAccept answers true once accepted). The week and day views can create events by keyboard: roving hour slots, the arrows, Home and End move, Enter or Space create an hour. The time zone field works fully by keyboard (Enter takes the first zone found without sending the form, Escape empties the search).

## 0.3.2

The calendar's side panel, its add, edit and delete dialogs, sharing with fingerprints and permissions, ICS import with its summary and the locked state; every field now carries interface-web-library's EncryptionBadge.

## 0.3.1

The calendar client on the folder client (calendars, events, ICS import and export), and the server pieces: event tables for any schema, the folder library's readable hook, range reads and due reminders.

## 0.3.0

The calendar's interface pieces: the toolbar, the month, week, day and agenda views, and the event editor (repeat presets as RRULE values, reminders, guests, time zones, each field marked with its protection).

## 0.2.1

Recurrence in the event's own time zone (RFC 5545 rules, exclusions, occurrences in a range), and ICS import and export that read Google and Proton Calendar files.

## 0.2.0

The event's types and schemas: EventContent (encrypted), EventSchedule (readable), Occurrence and the calendar's metadata.

## 0.1.0

Started from the Sharadox library template: the scaffold, its license and the branch flow.
