import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { ICS_SKIP_REASONS, parseIcs } from "@sharadox/calendar-web-library/ics-parse";
import type { IcsSkipReason } from "@sharadox/calendar-web-library/ics-parse/type";

const fixture = (name: string) => readFileSync(`${process.cwd()}/source/ics-parse/fixture/${name}.ics`, "utf8");
const LISBON = { timeZone: "Europe/Lisbon" };

/** A calendar holding the given VEVENT lines. */
const calendar = (...events: string[][]) =>
  [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    ...events.flatMap((lines) => ["BEGIN:VEVENT", ...lines, "END:VEVENT"]),
    "END:VCALENDAR",
  ].join("\r\n");

test("reads a Google Calendar export: zones, rules, exclusions, an override, alarms, guests, all-day events", () => {
  const { events, skipped } = parseIcs(fixture("google"), { timeZone: "UTC" });
  expect(skipped).toEqual([{ reason: "cancelled", line: 89 }]);
  expect(events).toHaveLength(4);
  expect(events[0]).toEqual({
    content: {
      version: 1,
      title: "Weekly sync",
      notes: "Agenda: status, blockers\nand next steps",
      place: "Sala 2, Rua Exemplo 10",
      guests: [
        { name: "Example Owner", email: "owner@example.com" },
        { name: "Ana Exemplo", email: "ana@example.com" },
      ],
      uid: "weekly-sync@google.com",
    },
    schedule: {
      start: "2027-01-04T09:00:00Z",
      end: "2027-01-04T09:30:00Z",
      timeZone: "Europe/Lisbon",
      allDay: false,
      rule: "FREQ=WEEKLY;UNTIL=20270329T085959Z;BYDAY=MO",
      exclusions: ["2027-01-11T09:00:00Z", "2027-01-18T09:00:00Z"],
      reminders: [600, 86_400],
    },
  });
  expect(events[1]).toMatchObject({
    content: { title: "Weekly sync (moved)", uid: "weekly-sync@google.com/2027-01-18T09:00:00Z" },
    schedule: { start: "2027-01-18T10:00:00Z", end: "2027-01-18T10:30:00Z", rule: null, exclusions: [] },
  });
  expect(events[2]!.schedule).toEqual({
    start: "2027-04-25",
    end: "2027-04-26",
    timeZone: "Europe/Lisbon",
    allDay: true,
    rule: "FREQ=YEARLY",
    exclusions: [],
    reminders: [],
  });
  expect(events[3]).toMatchObject({
    content: { title: "Dentist", place: "Clínica Exemplo, Faro", notes: "", guests: [], uid: "dentist@google.com" },
    schedule: { start: "2027-02-10T15:00:00Z", timeZone: "Europe/Lisbon", reminders: [1_800] },
  });
});

test("reads a Proton Calendar export: VTIMEZONE ignored, DURATION, all-day alarms, a broken event skipped", () => {
  const { events, skipped } = parseIcs(fixture("proton"), LISBON);
  expect(skipped).toEqual([{ reason: "missing-start", line: 61 }]);
  expect(events.map(({ schedule }) => schedule)).toEqual([
    {
      start: "2027-01-05T17:30:00Z",
      end: "2027-01-05T18:30:00Z",
      timeZone: "Europe/Zurich",
      allDay: false,
      rule: "FREQ=WEEKLY;COUNT=10;BYDAY=TU,TH",
      exclusions: [],
      reminders: [900],
    },
    {
      start: "2027-03-10",
      end: "2027-03-13",
      timeZone: "Europe/Lisbon",
      allDay: true,
      rule: null,
      exclusions: [],
      reminders: [54_000],
    },
    {
      start: "2027-04-02T07:00:00Z",
      end: "2027-04-02T07:45:00Z",
      timeZone: "Europe/Zurich",
      allDay: false,
      rule: null,
      exclusions: [],
      reminders: [],
    },
  ]);
  expect(events[0]!.content).toMatchObject({ title: "Gym", notes: "Bring a towel.", uid: "proton-gym-0001@proton.me" });
  expect(events[2]!.content.guests).toEqual([{ name: "Rui Exemplo", email: "rui@example.com" }]);
});

test("reads floating times in the given zone, Windows zone names, and missing ends", () => {
  const { events } = parseIcs(
    calendar(
      ["UID:a", "DTSTART:20270701T090000", "DTEND:20270701T100000"],
      ["UID:b", "DTSTART;TZID=GMT Standard Time:20270701T090000"],
      ["UID:c", "DTSTART;VALUE=DATE:20270701"],
      ["UID:d", "DTSTART;VALUE=DATE:20270701", "DURATION:P2D"],
      ["UID:e", "DTSTART:20270701T090000Z", "DTEND;VALUE=DATE:20270702"],
    ),
    LISBON,
  );
  expect(events.map(({ schedule }) => [schedule.start, schedule.end, schedule.timeZone])).toEqual([
    ["2027-07-01T08:00:00Z", "2027-07-01T09:00:00Z", "Europe/Lisbon"],
    ["2027-07-01T08:00:00Z", "2027-07-01T08:00:00Z", "Europe/London"],
    ["2027-07-01", "2027-07-02", "Europe/Lisbon"],
    ["2027-07-01", "2027-07-03", "Europe/Lisbon"],
    ["2027-07-01T09:00:00Z", "2027-07-01T23:00:00Z", "Europe/Lisbon"],
  ]);
  expect(events.map(({ content }) => content)[0]).toEqual({
    version: 1,
    title: "",
    notes: "",
    place: "",
    guests: [],
    uid: "a",
  });
});

test("reads exclusions as dates or times, and alarms relative to the end or at an instant", () => {
  const { events } = parseIcs(
    calendar(
      [
        "UID:a",
        "DTSTART;TZID=Europe/Lisbon:20270104T090000",
        "DTEND;TZID=Europe/Lisbon:20270104T100000",
        "RRULE:FREQ=DAILY;COUNT=5",
        "EXDATE;VALUE=DATE:20270105,20270106",
        "EXDATE:20270107T090000Z",
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        "TRIGGER;RELATED=END:PT0S",
        "END:VALARM",
        "BEGIN:VALARM",
        "ACTION:EMAIL",
        "TRIGGER;VALUE=DATE-TIME:20270104T080000Z",
        "END:VALARM",
        "BEGIN:VALARM",
        "ACTION:AUDIO",
        "TRIGGER:-PT5M",
        "END:VALARM",
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        "TRIGGER:soon",
        "END:VALARM",
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        "END:VALARM",
      ],
      [
        "UID:b",
        "DTSTART;VALUE=DATE:20270104",
        "RRULE:FREQ=DAILY;COUNT=3",
        "EXDATE;VALUE=DATE:20270105",
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        "TRIGGER;VALUE=DATE-TIME:20270103T080000Z",
        "END:VALARM",
      ],
    ),
    LISBON,
  );
  expect(events[0]!.schedule.exclusions).toEqual([
    "2027-01-05T09:00:00Z",
    "2027-01-06T09:00:00Z",
    "2027-01-07T09:00:00Z",
  ]);
  expect(events[0]!.schedule.reminders).toEqual([-3_600, 3_600]);
  expect(events[1]!.schedule).toMatchObject({ exclusions: ["2027-01-05"], reminders: [] });
});

test("skips, with the reason's identifier and the line, what it can't read, and goes on", () => {
  const text = calendar(
    ["UID:a", "DTSTART:2027-01-04"],
    ["UID:b", "DTSTART:20270231T090000Z"],
    ["UID:c", "DTSTART;TZID=Customized Time Zone:20270104T090000"],
    ["UID:d", "DTSTART:20270104T090000Z", "DURATION:soon"],
    ["UID:e", "DTSTART:20270104T090000Z", "RRULE:FREQ=HOURLY"],
    ["UID:f", "DTSTART:20270104T090000Z", "DTEND:20270104T080000Z"],
    ["UID:g", "DTSTART;VALUE=DATE:20270104T090000"],
    ["UID:h", "DTSTART:20270104T090000Z", "SUMMARY:Fine", "BEGIN:X-THING", "SUMMARY:Not mine", "END:X-THING"],
    ["UID:h", "DTSTART:20270105T090000Z", "SUMMARY:Fine again"],
    ["UID:j", "DTSTART;VALUE=DATE:20270104", "DURATION:P99999999D"],
  );
  const { events, skipped } = parseIcs(`${text}\r\nBEGIN:VEVENT\r\nUID:i`, LISBON);
  expect(events.map(({ content }) => content.title)).toEqual(["Fine"]);
  expect(skipped).toEqual([
    { reason: "invalid", line: 3 },
    { reason: "invalid", line: 7 },
    { reason: "unknown-time-zone", line: 11 },
    { reason: "invalid", line: 15 },
    { reason: "unsupported-rule", line: 20 },
    { reason: "invalid", line: 25 },
    { reason: "invalid", line: 30 },
    { reason: "duplicate", line: 42 },
    { reason: "invalid", line: 47 },
    { reason: "unterminated", line: 53 },
  ]);
  const reasons: IcsSkipReason[] = skipped.map(({ reason }) => reason);
  expect(reasons.every((reason) => ICS_SKIP_REASONS.includes(reason))).toBe(true);
});

test("an event begun inside another that never ended is skipped, and an override without its event stands alone", () => {
  const text = [
    "BEGIN:VEVENT",
    "UID:a",
    "BEGIN:VEVENT",
    "UID:b",
    "DTSTART:20270104T090000Z",
    "RECURRENCE-ID:20270104T080000Z",
    "END:VEVENT",
    "BEGIN:VEVENT",
    "UID:c",
    "DTSTART;VALUE=DATE:20270104",
    "RECURRENCE-ID;VALUE=DATE:20270103",
    "END:VEVENT",
    "BEGIN:VEVENT",
    "DTSTART:20270104T090000Z",
    "RECURRENCE-ID:20270104T080000Z",
    "END:VEVENT",
  ].join("\n");
  const { events, skipped } = parseIcs(text, LISBON);
  expect(skipped).toEqual([{ reason: "unterminated", line: 1 }]);
  expect(events.map(({ content }) => content.uid)).toEqual(["b/2027-01-04T08:00:00Z", "c/2027-01-03", ""]);
});

test("an override's original start is excluded only once", () => {
  const master = ["UID:m", "DTSTART:20270104T090000Z", "RRULE:FREQ=DAILY", "EXDATE:20270105T090000Z"];
  const override = ["UID:m", "DTSTART:20270105T100000Z", "RECURRENCE-ID:20270105T090000Z"];
  const { events } = parseIcs(calendar(master, override), { timeZone: "UTC" });
  expect(events[0]!.schedule.exclusions).toEqual(["2027-01-05T09:00:00Z"]);
});

test("keeps guests named without an email, and leaves out empty ones", () => {
  const { events } = parseIcs(
    calendar(["UID:a", "DTSTART:20270104T090000Z", "ATTENDEE;CN=Ana:", "ATTENDEE:", "ATTENDEE;CN=Ana:"]),
    LISBON,
  );
  expect(events[0]!.content.guests).toEqual([{ name: "Ana", email: "" }]);
});
