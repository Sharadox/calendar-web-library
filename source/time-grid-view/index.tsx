"use client";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { addDays } from "@sharadox/interface-web-library/calendar-date";
import { zonedParts } from "@sharadox/time-web-library/zoned-time";
import { classNames } from "@sharadox/web-library/class-name";
import { CALENDAR_WORDS, intlLocale, say } from "@sharadox/calendar-web-library/calendar-words";
import { allDayOnDay, daySegments, instantAt, occurrenceKey } from "@sharadox/calendar-web-library/occurrence-layout";
import type { TimeGridViewProperties } from "@sharadox/calendar-web-library/time-grid-view/type";
import styles from "./index.module.scss";

const DAY_MINUTES = 1440;
/** How far the pointer moves before a press becomes a drag. */
const DRAG_PIXELS = 5;
const percent = (minutes: number) => `${(minutes / DAY_MINUTES) * 100}%`;
const capital = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1);

/** A drag on a day's empty time: where it began (minutes and pixels) and where the pointer is. */
interface Drag {
  day: string;
  anchor: number;
  startY: number;
  minute: number;
  moved: boolean;
}

/**
 * Days side by side on an hour grid that scrolls on its own (opened at the working hours): a row of all-day
 * occurrences above, timed ones on their hours (those that overlap side by side), and the current time's line
 * across today. A drag on empty time, or a press (an hour), asks to create an event there; a press on a day's
 * all-day row, an all-day one.
 *
 * @example
 * <TimeGridView locale="en" timeZone="Europe/Lisbon" days={days} today={today} occurrences={occurrences} onCreate={create} />
 */
export function TimeGridView({
  locale,
  timeZone,
  days,
  today,
  now,
  occurrences,
  onOccurrenceSelect,
  onCreate,
  minuteStep = 15,
  scrollHour = 7,
  className,
}: TimeGridViewProperties) {
  const language = intlLocale(locale);
  const scroll = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [clock, setClock] = useState<Date | null>(null);

  useEffect(() => {
    if (now) return;
    const tick = () => setClock(new Date());
    tick();
    const timer = setInterval(tick, 60_000);
    return () => clearInterval(timer);
  }, [now]);
  useEffect(() => {
    const area = scroll.current!;
    const hours = area.querySelector<HTMLElement>("[data-hours]")!;
    area.scrollTop = hours.offsetTop + (hours.offsetHeight * scrollHour) / 24;
  }, [scrollHour]);

  const shownNow = now ?? clock;
  const nowParts = shownNow && zonedParts(shownNow, timeZone);
  const dateOf = (iso: string) => new Date(`${iso}T00:00:00Z`);
  const fullDate = new Intl.DateTimeFormat(language, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const weekday = new Intl.DateTimeFormat(language, { weekday: "short", timeZone: "UTC" });
  const hour = new Intl.DateTimeFormat(language, { hour: "numeric", timeZone: "UTC" });
  const time = new Intl.DateTimeFormat(language, { hour: "numeric", minute: "2-digit", timeZone });
  const repeats = say(CALENDAR_WORDS.agenda.repeats, locale);

  const minuteAt = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return Math.min(Math.max(((event.clientY - box.top) / box.height) * DAY_MINUTES, 0), DAY_MINUTES);
  };
  const range = ({ anchor, minute, moved }: Drag): [number, number] => {
    if (!moved) {
      const start = Math.min(anchor, DAY_MINUTES - 60);
      return [start, start + 60];
    }
    return [
      Math.min(anchor, Math.floor(minute / minuteStep) * minuteStep),
      Math.max(anchor + (minute > anchor ? 0 : minuteStep), Math.ceil(minute / minuteStep) * minuteStep),
    ];
  };
  const pointerDown = (event: PointerEvent<HTMLDivElement>, day: string) => {
    if (!onCreate || event.button !== 0 || event.target !== event.currentTarget) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const minute = minuteAt(event);
    setDrag({ day, anchor: Math.floor(minute / minuteStep) * minuteStep, startY: event.clientY, minute, moved: false });
  };
  const pointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    const minute = minuteAt(event);
    setDrag({ ...drag, minute, moved: drag.moved || Math.abs(event.clientY - drag.startY) > DRAG_PIXELS });
  };
  const pointerUp = () => {
    if (!drag) return;
    const [start, end] = range(drag);
    setDrag(null);
    onCreate!({ start: instantAt(drag.day, start, timeZone), end: instantAt(drag.day, end, timeZone), allDay: false });
  };

  return (
    <div
      ref={scroll}
      data-testid="time-scroll"
      className={classNames(styles.scroll, className)}
      style={{ "--time-grid-days": days.length } as CSSProperties}
    >
      <div className={styles.grid}>
        <div className={styles.corner} aria-hidden="true" />
        {days.map((iso) => (
          <div
            key={iso}
            data-testid="day-heading"
            aria-hidden="true"
            data-today={iso === today ? "" : undefined}
            className={styles.heading}
          >
            <span className={styles.weekday}>{weekday.format(dateOf(iso))}</span>
            <span className={styles.number}>{Number(iso.slice(8))}</span>
          </div>
        ))}
        <div className={styles.allDayLabel}>{say(CALENDAR_WORDS.common.allDay, locale)}</div>
        {days.map((iso) => (
          <div
            key={iso}
            role="group"
            aria-label={`${say(CALENDAR_WORDS.time.allDayRow, locale)}, ${capital(fullDate.format(dateOf(iso)))}`}
            className={styles.allDay}
            onClick={(event) => {
              if (event.target === event.currentTarget) onCreate?.({ start: iso, end: addDays(iso, 1), allDay: true });
            }}
          >
            {allDayOnDay(occurrences, iso).map((occurrence) => (
              <button
                key={occurrenceKey(occurrence)}
                type="button"
                className={styles.chip}
                style={{ "--occurrence-color": occurrence.color } as CSSProperties}
                onClick={() => onOccurrenceSelect?.(occurrence)}
              >
                {occurrence.title}
              </button>
            ))}
          </div>
        ))}
        <div className={styles.hours} data-hours="" aria-hidden="true">
          {Array.from({ length: 24 }, (_, index) => (
            <span key={index} className={styles.hour}>
              {index > 0 && hour.format(new Date(Date.UTC(2027, 0, 1, index)))}
            </span>
          ))}
        </div>
        {days.map((iso) => {
          const [previewStart, previewEnd] = drag?.day === iso && drag.moved ? range(drag) : [0, 0];
          return (
            <div
              key={iso}
              role="group"
              aria-label={capital(fullDate.format(dateOf(iso)))}
              aria-current={iso === today ? "date" : undefined}
              className={styles.day}
              onPointerDown={(event) => pointerDown(event, iso)}
              onPointerMove={pointerMove}
              onPointerUp={pointerUp}
              onPointerCancel={() => setDrag(null)}
            >
              {daySegments(occurrences, iso, timeZone).map(({ occurrence, start, end, lane, lanes }) => (
                <button
                  key={occurrenceKey(occurrence)}
                  type="button"
                  className={styles.occurrence}
                  style={
                    {
                      top: percent(start),
                      height: percent(end - start),
                      left: `${(lane / lanes) * 100}%`,
                      width: `${100 / lanes}%`,
                      "--occurrence-color": occurrence.color,
                    } as CSSProperties
                  }
                  onClick={() => onOccurrenceSelect?.(occurrence)}
                >
                  <span className={styles.title}>{occurrence.title}</span>
                  <span className={styles.time}>
                    {time.formatRange(new Date(occurrence.start), new Date(occurrence.end))}
                  </span>
                  {occurrence.recurring && <span className={styles.hidden}>{repeats}</span>}
                </button>
              ))}
              {previewEnd > previewStart && (
                <div
                  data-testid="create-preview"
                  className={styles.preview}
                  style={{ top: percent(previewStart), height: percent(previewEnd - previewStart) }}
                />
              )}
              {nowParts && nowParts.date === iso && (
                <div data-testid="now" className={styles.now} style={{ top: percent(nowParts.minutes) }}>
                  <span className={styles.hidden}>{say(CALENDAR_WORDS.time.now, locale)}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
