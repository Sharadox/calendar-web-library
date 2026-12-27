"use client";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { addDays, addMonths, startOfWeek } from "@sharadox/interface-web-library/calendar-date";
import { classNames } from "@sharadox/web-library/class-name";
import { periodDays, periodTitle } from "@sharadox/calendar-web-library/calendar-period";
import { CALENDAR_WORDS, intlLocale, say } from "@sharadox/calendar-web-library/calendar-words";
import { occurrenceKey, occurrencesOnDay } from "@sharadox/calendar-web-library/occurrence-layout";
import type { MonthViewProperties } from "@sharadox/calendar-web-library/month-view/type";
import styles from "./index.module.scss";

const sameMonth = (first: string, second: string) => first.slice(0, 7) === second.slice(0, 7);
const capital = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1);

/**
 * A month as a grid of six weeks from the chosen weekday: each day lists its occurrences as chips in their
 * calendar's color (all-day ones filled, timed ones with their time), then "+N More"; today is marked. The keyboard
 * moves over the days like a date picker's grid (arrows, Home, End, Page Up, Page Down) and Enter or Space chooses
 * one; going past the month asks the application to show the next.
 *
 * @example
 * <MonthView locale="en" timeZone="Europe/Lisbon" date={date} today={today} occurrences={occurrences} onDaySelect={openDay} />
 */
export function MonthView({
  locale,
  timeZone,
  date,
  today,
  weekStart = 1,
  occurrences,
  maximumShown = 3,
  onDaySelect,
  onOccurrenceSelect,
  onDateChange,
  className,
}: MonthViewProperties) {
  const language = intlLocale(locale);
  const [focused, setFocused] = useState(sameMonth(today, date) ? today : date);
  const [seen, setSeen] = useState(date);
  if (seen !== date) {
    // The application chose another day: the keyboard goes there unless it is already in that month.
    setSeen(date);
    if (!sameMonth(focused, date)) setFocused(date);
  }
  const grid = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) return;
    const target = grid.current!.querySelector<HTMLElement>(`[data-date="${focused}"]`);
    if (target) {
      moved.current = false;
      target.focus();
    }
  }, [focused, date]);

  const days = periodDays("month", date, weekStart);
  const weeks = Array.from({ length: days.length / 7 }, (_, index) => days.slice(index * 7, index * 7 + 7));
  const fullDate = new Intl.DateTimeFormat(language, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const weekday = new Intl.DateTimeFormat(language, { weekday: "short", timeZone: "UTC" });
  const time = new Intl.DateTimeFormat(language, { hour: "numeric", minute: "2-digit", timeZone });
  const dateOf = (iso: string) => new Date(`${iso}T00:00:00Z`);

  const move = (to: string) => {
    moved.current = true;
    setFocused(to);
    if (!sameMonth(to, date)) onDateChange?.(to);
  };
  const keyDown = (event: KeyboardEvent<HTMLDivElement>, iso: string) => {
    if (event.target !== event.currentTarget) return;
    const weekFirst = startOfWeek(iso, weekStart);
    const next: Record<string, string> = {
      ArrowLeft: addDays(iso, -1),
      ArrowRight: addDays(iso, 1),
      ArrowUp: addDays(iso, -7),
      ArrowDown: addDays(iso, 7),
      Home: weekFirst,
      End: addDays(weekFirst, 6),
      PageUp: addMonths(iso, -1),
      PageDown: addMonths(iso, 1),
    };
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onDaySelect?.(iso);
    } else if (next[event.key]) {
      event.preventDefault();
      move(next[event.key]!);
    }
  };

  return (
    <div className={classNames(styles.month, className)}>
      <div ref={grid} role="grid" aria-label={periodTitle("month", date, language, weekStart)} className={styles.grid}>
        <div role="row" className={styles.row}>
          {weeks[0]!.map((iso) => (
            <div key={iso} role="columnheader" className={styles.weekday}>
              {weekday.format(dateOf(iso))}
            </div>
          ))}
        </div>
        {weeks.map((week) => (
          <div key={week[0]} role="row" className={styles.row}>
            {week.map((iso) => {
              const listed = occurrencesOnDay(occurrences, iso, timeZone);
              const hidden = listed.length - maximumShown;
              return (
                <div
                  key={iso}
                  role="gridcell"
                  data-date={iso}
                  tabIndex={iso === focused ? 0 : -1}
                  aria-label={capital(fullDate.format(dateOf(iso)))}
                  aria-current={iso === today ? "date" : undefined}
                  data-outside={sameMonth(iso, date) ? undefined : ""}
                  className={styles.day}
                  onClick={() => onDaySelect?.(iso)}
                  onKeyDown={(event) => keyDown(event, iso)}
                >
                  <span className={styles.number} aria-hidden="true">
                    {Number(iso.slice(8))}
                  </span>
                  {listed.slice(0, maximumShown).map((occurrence) => (
                    <button
                      key={occurrenceKey(occurrence)}
                      type="button"
                      className={styles.chip}
                      data-all-day={occurrence.allDay ? "" : undefined}
                      style={{ "--occurrence-color": occurrence.color } as CSSProperties}
                      onClick={(event) => {
                        event.stopPropagation();
                        onOccurrenceSelect?.(occurrence);
                      }}
                    >
                      {!occurrence.allDay && (
                        <span className={styles.time}>{time.format(new Date(occurrence.start))}</span>
                      )}
                      <span className={styles.title}>{occurrence.title}</span>
                      {occurrence.recurring && (
                        <span className={styles.hidden}>{say(CALENDAR_WORDS.agenda.repeats, locale)}</span>
                      )}
                    </button>
                  ))}
                  {hidden > 0 && (
                    <button
                      type="button"
                      className={styles.more}
                      onClick={(event) => {
                        event.stopPropagation();
                        onDaySelect?.(iso);
                      }}
                    >
                      {CALENDAR_WORDS.month.more[locale](hidden)}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
