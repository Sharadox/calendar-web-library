import type { IcsLine } from "@sharadox/calendar-web-library/ics-line/type";

/** Splits a content line's head (`NAME;PARAM=VALUE;…`) from its value at the first colon outside quotes. */
function readLine(text: string, line: number): IcsLine {
  let quoted = false;
  let colon = -1;
  for (let index = 0; index < text.length && colon < 0; index += 1) {
    if (text[index] === '"') quoted = !quoted;
    else if (text[index] === ":" && !quoted) colon = index;
  }
  if (colon <= 0) return { name: "", parameters: {}, value: text, line };
  const pieces = text.slice(0, colon).match(/(?:[^;"]|"[^"]*")+/g)!;
  const parameters: Record<string, string> = {};
  for (const piece of pieces.slice(1)) {
    const equals = piece.indexOf("=");
    const name = (equals < 0 ? piece : piece.slice(0, equals)).toUpperCase();
    parameters[name] = equals < 0 ? "" : piece.slice(equals + 1).replaceAll('"', "");
  }
  return { name: pieces[0]!.toUpperCase(), parameters, value: text.slice(colon + 1), line };
}

/**
 * Reads an ICS file's content lines: unfolds continued lines (a line break followed by a space or a tab), takes CRLF
 * or LF, skips empty lines, and gives each line's name and parameters (upper case; quotes removed), its raw value
 * and the line number it began on. A line without a name and a colon has an empty name.
 *
 * @example
 * readIcsLines("SUMMARY:Lunch\r\n with Ana"); // [{ name: "SUMMARY", parameters: {}, value: "Lunch with Ana", line: 1 }]
 */
export function readIcsLines(text: string): IcsLine[] {
  const logical: { text: string; line: number }[] = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    const last = logical.at(-1);
    if ((raw.startsWith(" ") || raw.startsWith("\t")) && last) last.text += raw.slice(1);
    else logical.push({ text: raw, line: index + 1 });
  });
  return logical.filter(({ text: line }) => line !== "").map(({ text: line, line: number }) => readLine(line, number));
}

/**
 * Reads an ICS TEXT value: `\n` (or `\N`) is a line break, `\\`, `\;`, `\,` and any other escaped character itself.
 *
 * @example
 * unescapeIcsText("One\\, two\\nthree"); // "One, two\nthree"
 */
export function unescapeIcsText(value: string): string {
  return value.replaceAll(/\\(.)/g, (_, character: string) =>
    character === "n" || character === "N" ? "\n" : character,
  );
}

/**
 * Writes a text as an ICS TEXT value, escaping backslashes, semicolons, commas and line breaks.
 *
 * @example
 * escapeIcsText("One, two\nthree"); // "One\\, two\\nthree"
 */
export function escapeIcsText(text: string): string {
  return text.replaceAll(/[\\;,]/g, (character) => `\\${character}`).replaceAll(/\r?\n/g, "\\n");
}

const encoder = new TextEncoder();

/**
 * Folds a content line to at most 75 octets a line (RFC 5545), each continuation starting with a space, never
 * cutting a character in two. The pieces are joined with CRLF.
 *
 * @example
 * foldIcsLine(`DESCRIPTION:${"a".repeat(100)}`).split("\r\n").length; // 2
 */
export function foldIcsLine(line: string): string {
  const pieces: string[] = [];
  let piece = "";
  let size = 0;
  for (const character of line) {
    const bytes = encoder.encode(character).length;
    if (size + bytes > (pieces.length === 0 ? 75 : 74)) {
      pieces.push(piece);
      piece = "";
      size = 0;
    }
    piece += character;
    size += bytes;
  }
  pieces.push(piece);
  return pieces.join("\r\n ");
}
