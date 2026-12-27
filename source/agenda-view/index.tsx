"use client";
import type { CSSProperties } from "react";
import { addDays } from "@sharadox/interface-web-library/calendar-date";
import { EmptyState } from "@sharadox/interface-web-library/empty-state";
import { classNames } from "@sharadox/web-library/class-name";
import { AGENDA_DAYS } from "@sharadox/calendar-web-library/calendar-period";
import { CALENDAR_WORDS, intlLocale, say } from "@sharadox/calendar-web-library/calendar-words";
import { occurrenceKey, occurrencesOnDay } from "@sharadox/calendar-web-library/occurrence-layout";
import type { AgendaViewProperties } from "@sharadox/calendar-web-library/agenda-view/type";
import styles from "./index.module.scss";

const capital = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1);

/**
 * The coming days as a list, grouped by day (only the days with something on them), each occurrence with its time
 * (or All Day), its calendar's color and its title; today marked. With nothing coming, it says so.
 *
 * @example
 * <AgendaView locale="en" timeZone="Europe/Lisbon" date={today} today={today} occurrences={occurrences} />
 */
export function AgendaView({
  locale,
  timeZone,
  date,
  today,
  days = AGENDA_DAYS,
  occurrences,
  onOccurrenceSelect,
  className,
}: AgendaViewProperties) {
  const words = CALENDAR_WORDS.agenda;
  const language = intlLocale(locale);
  const fullDate = new Intl.DateTimeFormat(language, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const time = new Intl.DateTimeFormat(language, { hour: "numeric", minute: "2-digit", timeZone });
  const listed = Array.from({ length: days }, (_, index) => addDays(date, index))
    .map((iso) => ({ iso, occurrences: occurrencesOnDay(occurrences, iso, timeZone) }))
    .filter((day) => day.occurrences.length > 0);

  return (
    <section aria-label={say(words.label, locale)} className={classNames(styles.agenda, className)}>
      {listed.length === 0 ? (
        <EmptyState
          icon="calendar"
          title={say(words.empty, locale)}
          description={say(words.emptyDescription, locale)}
        />
      ) : (
        listed.map(({ iso, occurrences: dayOccurrences }) => (
          <div key={iso} className={styles.day} data-today={iso === today ? "" : undefined}>
            <h3 className={styles.date}>
              {capital(fullDate.format(new Date(`${iso}T00:00:00Z`)))}
              {iso === today && <span className={styles.today}>{say(CALENDAR_WORDS.toolbar.today, locale)}</span>}
            </h3>
            <ul className={styles.list}>
              {dayOccurrences.map((occurrence) => (
                <li key={occurrenceKey(occurrence)}>
                  <button
                    type="button"
                    className={styles.occurrence}
                    style={{ "--occurrence-color": occurrence.color } as CSSProperties}
                    onClick={() => onOccurrenceSelect?.(occurrence)}
                  >
                    <span className={styles.time}>
                      {occurrence.allDay
                        ? say(CALENDAR_WORDS.common.allDay, locale)
                        : time.formatRange(new Date(occurrence.start), new Date(occurrence.end))}
                    </span>
                    <span className={styles.title}>{occurrence.title}</span>
                    {occurrence.recurring && <span className={styles.hidden}>{say(words.repeats, locale)}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}
