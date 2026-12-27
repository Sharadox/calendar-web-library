import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { formatIcs } from "@sharadox/calendar-web-library/ics-format";
import { parseIcs } from "@sharadox/calendar-web-library/ics-parse";
import type { IcsFormatEvent } from "@sharadox/calendar-web-library/ics-format/type";

const OPTIONS = { productId: "-//Example//Calendar//EN", stamp: "2027-01-01T00:00:00Z" };

const content = (title: string, extra: Partial<IcsFormatEvent["content"]> = {}): IcsFormatEvent["content"] => ({
  version: 1,
  title,
  notes: "",
  place: "",
  guests: [],
  uid: `${title}@example.com`,
  ...extra,
});

const events: IcsFormatEvent[] = [
  {
    content: content("Weekly sync", {
      notes: "Agenda: status, blockers; next steps\nand a long line ".repeat(4),
      place: "Sala 2, Rua Exemplo 10",
      guests: [
        { name: "Pires, Ana", email: "ana@example.com" },
        { name: "", email: "rui@example.com" },
      ],
    }),
    schedule: {
      start: "2027-01-04T09:00:00Z",
      end: "2027-01-04T09:30:00Z",
      timeZone: "Europe/Lisbon",
      allDay: false,
      rule: "FREQ=WEEKLY;UNTIL=20270405T085959Z;BYDAY=MO",
      exclusions: ["2027-01-11T09:00:00Z", "2027-04-05T08:00:00Z"],
      reminders: [600, 86_400],
    },
  },
  {
    content: content("Freedom Day"),
    schedule: {
      start: "2027-04-25",
      end: "2027-04-26",
      timeZone: "Europe/Lisbon",
      allDay: true,
      rule: "FREQ=YEARLY",
      exclusions: ["2028-04-25"],
      reminders: [],
    },
  },
  {
    content: content("Dentist", { place: "Clínica Exemplo, Faro" }),
    schedule: {
      start: "2027-02-10T15:00:00Z",
      end: "2027-02-10T16:00:00Z",
      timeZone: "Europe/Lisbon",
      allDay: false,
      rule: null,
      exclusions: [],
      reminders: [0],
    },
  },
];

test("writes a valid VCALENDAR: the caller's PRODID, CRLF endings, lines folded to 75 octets", () => {
  const text = formatIcs(events, { ...OPTIONS, name: "Work, mine" });
  expect(text.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Example//Calendar//EN\r\n")).toBe(true);
  expect(text.endsWith("END:VCALENDAR\r\n")).toBe(true);
  expect(text.replaceAll("\r\n", "")).not.toMatch(/[\r\n]/);
  for (const line of text.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  expect(text).toContain("X-WR-CALNAME:Work\\, mine\r\n");
  expect(text).toContain("DTSTART;TZID=Europe/Lisbon:20270104T090000\r\n");
  expect(text).toContain("DTSTART;TZID=Europe/Lisbon:20270210T150000\r\n");
  expect(text).toContain("DTSTART;VALUE=DATE:20270425\r\n");
  expect(text).toContain("EXDATE;TZID=Europe/Lisbon:20270405T090000\r\n");
  expect(text).toContain('ATTENDEE;CN="Pires, Ana":mailto:ana@example.com\r\n');
  expect(text).toContain("ATTENDEE:mailto:rui@example.com\r\n");
  expect(text).toContain("TRIGGER:-PT10M\r\n");
  expect(text).toContain("TRIGGER:PT0S\r\n");
  expect(text).toContain("DTSTAMP:20270101T000000Z\r\n");
  expect(text).toContain("BEGIN:DAYLIGHT\r\nDTSTART:20270328T010000\r\nTZOFFSETFROM:+0000\r\nTZOFFSETTO:+0100\r\n");
  expect(text).toContain("BEGIN:STANDARD\r\nDTSTART:20271031T020000\r\nTZOFFSETFROM:+0100\r\nTZOFFSETTO:+0000\r\n");
});

test("reads back what it wrote, every event the same", () => {
  const { events: read, skipped } = parseIcs(formatIcs(events, OPTIONS), { timeZone: "UTC" });
  expect(skipped).toEqual([]);
  expect(read).toEqual(events.map(({ content: eventContent, schedule }) => ({ content: eventContent, schedule })));
});

test("reads back an imported Google export the same way", () => {
  const google = readFileSync(`${process.cwd()}/source/ics-parse/fixture/google.ics`, "utf8");
  const { events: imported } = parseIcs(google, { timeZone: "UTC" });
  expect(parseIcs(formatIcs(imported, OPTIONS), { timeZone: "UTC" }).events).toEqual(imported);
});

test("writes UNTIL in UTC for a zoned start, and a zone without changes with one fixed offset", () => {
  const schedule = { ...events[0]!.schedule, exclusions: [], reminders: [] };
  const text = (rule: string, timeZone = "Europe/Lisbon") =>
    formatIcs([{ content: content("x"), schedule: { ...schedule, rule, timeZone } }], OPTIONS);
  expect(text("FREQ=DAILY;UNTIL=20270110T090000")).toContain("RRULE:FREQ=DAILY;UNTIL=20270110T090000Z\r\n");
  expect(text("FREQ=DAILY;UNTIL=20270710")).toContain("RRULE:FREQ=DAILY;UNTIL=20270710T225959Z\r\n");
  expect(text("FREQ=DAILY", "Asia/Tokyo")).toContain(
    "BEGIN:STANDARD\r\nDTSTART:19700101T000000\r\nTZOFFSETFROM:+0900\r\nTZOFFSETTO:+0900\r\nEND:STANDARD\r\n",
  );
  expect(text("FREQ=DAILY", "America/St_Johns")).toContain("TZOFFSETFROM:-0330\r\n");
});

test("uses the event's id, or a new one, as its UID when its content has none", () => {
  const plain = { ...events[2]!, content: content("", { uid: "" }) };
  expect(formatIcs([{ ...plain, id: "0190a000-0000-7000-8000-000000000001" }], OPTIONS)).toContain(
    "UID:0190a000-0000-7000-8000-000000000001\r\n",
  );
  expect(formatIcs([plain], OPTIONS)).toMatch(/UID:[0-9a-f-]{36}\r\n/);
  expect(formatIcs([plain], { productId: "x" })).toMatch(/DTSTAMP:\d{8}T\d{6}Z\r\n/);
  expect(formatIcs([plain], OPTIONS)).toContain("DESCRIPTION:Reminder\r\n");
});

test("names the zone most events use as the calendar's, and none for an empty calendar", () => {
  const tokyo = { ...events[2]!, schedule: { ...events[2]!.schedule, timeZone: "Asia/Tokyo" } };
  expect(formatIcs([events[2]!, tokyo, tokyo], OPTIONS)).toContain("X-WR-TIMEZONE:Asia/Tokyo\r\n");
  expect(formatIcs([], OPTIONS)).toBe(
    "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Example//Calendar//EN\r\nCALSCALE:GREGORIAN\r\nEND:VCALENDAR\r\n",
  );
});
