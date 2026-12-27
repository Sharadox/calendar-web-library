import { expect, test } from "vitest";
import { escapeIcsText, foldIcsLine, readIcsLines, unescapeIcsText } from "@sharadox/calendar-web-library/ics-line";

test("unfolds continued lines, keeps where each began, and reads names, parameters and values", () => {
  const text =
    'BEGIN:VEVENT\r\nSUMMARY:Lunch with\r\n  Ana\r\nATTENDEE;CN="Pires, Ana";ROLE=REQ-PARTICIPANT:mailto:ana@example.com\n\tX\r\n\r\nbroken\nEND:VEVENT';
  expect(readIcsLines(text)).toEqual([
    { name: "BEGIN", parameters: {}, value: "VEVENT", line: 1 },
    { name: "SUMMARY", parameters: {}, value: "Lunch with Ana", line: 2 },
    {
      name: "ATTENDEE",
      parameters: { CN: "Pires, Ana", ROLE: "REQ-PARTICIPANT" },
      value: "mailto:ana@example.comX",
      line: 4,
    },
    { name: "", parameters: {}, value: "broken", line: 7 },
    { name: "END", parameters: {}, value: "VEVENT", line: 8 },
  ]);
  expect(readIcsLines("dtstart;tzid=Europe/Lisbon;x=a=b:20270104T100000")[0]).toEqual({
    name: "DTSTART",
    parameters: { TZID: "Europe/Lisbon", X: "a=b" },
    value: "20270104T100000",
    line: 1,
  });
  expect(readIcsLines("X;FLAG:1")[0]!.parameters).toEqual({ FLAG: "" });
  expect(readIcsLines(" orphan")).toEqual([{ name: "", parameters: {}, value: " orphan", line: 1 }]);
  expect(readIcsLines("")).toEqual([]);
});

test("escapes and unescapes text values", () => {
  const text = "Notes; one, two\\three\nfour";
  expect(escapeIcsText(text)).toBe("Notes\\; one\\, two\\\\three\\nfour");
  expect(unescapeIcsText(escapeIcsText(text))).toBe(text);
  expect(unescapeIcsText("A\\Nb\\:c")).toBe("A\nb:c");
});

test("folds a line at 75 octets without cutting a character in two", () => {
  expect(foldIcsLine("SUMMARY:short")).toBe("SUMMARY:short");
  const long = `DESCRIPTION:${"é".repeat(80)}`;
  const pieces = foldIcsLine(long).split("\r\n");
  expect(pieces.every((piece) => new TextEncoder().encode(piece).length <= 75)).toBe(true);
  expect(pieces.slice(1).every((piece) => piece.startsWith(" "))).toBe(true);
  expect(pieces.map((piece, index) => (index === 0 ? piece : piece.slice(1))).join("")).toBe(long);
  expect(foldIcsLine("X:" + "😀".repeat(40)).split("\r\n").length).toBeGreaterThan(1);
});
