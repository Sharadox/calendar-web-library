"use client";
import { useMemo, useState, type KeyboardEvent } from "react";
import { Select } from "@sharadox/interface-web-library/select";
import { TextField } from "@sharadox/interface-web-library/text-field";
import { classNames } from "@sharadox/web-library/class-name";
import { CALENDAR_WORDS, say } from "@sharadox/calendar-web-library/calendar-words";
import type { TimeZoneSelectProperties } from "@sharadox/calendar-web-library/time-zone-select/type";
import styles from "./index.module.scss";

/** A zone's name as people read it ("America/New York"). */
const readable = (timeZone: string) => timeZone.replaceAll("_", " ");
/** What is compared with what is typed: lowercase, words apart. */
const searchable = (text: string) => text.toLowerCase().replaceAll(/[_/]/g, " ").trim();

/**
 * The time zone field: the interface's own select of time zones (each with its offset from GMT at that moment),
 * and a search field above it that narrows them as a name is typed ("lisbon", "new york"). The chosen zone always
 * stays among the choices. By keyboard: Enter in the search takes the first zone found (never sending the form
 * around it), Escape empties the search (and stops there, so a dialog around it stays open), and the select works
 * as the interface's selects do (the arrows, Home, End, Enter, a letter).
 *
 * @example
 * <TimeZoneSelect locale="en" label="Time Zone" value={timeZone} onChange={setTimeZone} />
 */
export function TimeZoneSelect({
  locale,
  label,
  value,
  onChange,
  timeZones,
  at,
  disabled,
  className,
}: TimeZoneSelectProperties) {
  const words = CALENDAR_WORDS.editor;
  const [query, setQuery] = useState("");
  const zones = useMemo(() => timeZones ?? Intl.supportedValuesOf("timeZone"), [timeZones]);
  const moment = useMemo(() => at ?? new Date(), [at]);
  const offsetOf = (timeZone: string) =>
    new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "shortOffset" })
      .formatToParts(moment)
      .find((part) => part.type === "timeZoneName")!.value;
  const wanted = searchable(query);
  const found = zones.filter((zone) => searchable(zone).includes(wanted));
  const searchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      if (found.length > 0) onChange(found[0]!);
    } else if (event.key === "Escape" && query !== "") {
      event.preventDefault();
      event.stopPropagation();
      setQuery("");
    }
  };
  const shown = zones.includes(value)
    ? zones.filter((zone) => zone === value || found.includes(zone))
    : [value, ...found];

  return (
    <div className={classNames(styles.field, className)}>
      <TextField
        type="search"
        label={say(words.timeZoneSearch, locale)}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={searchKeyDown}
        hint={wanted && found.length === 0 ? say(words.timeZoneNone, locale) : undefined}
        disabled={disabled}
      />
      <Select
        label={label}
        options={shown.map((zone) => ({ value: zone, label: `${readable(zone)} (${offsetOf(zone)})` }))}
        value={value}
        onChange={onChange}
        disabled={disabled}
      />
    </div>
  );
}
