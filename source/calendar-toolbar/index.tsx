"use client";
import { Button } from "@sharadox/interface-web-library/button";
import { ButtonGroup } from "@sharadox/interface-web-library/button-group";
import { Tabs } from "@sharadox/interface-web-library/tabs";
import { classNames } from "@sharadox/web-library/class-name";
import { periodMove, periodTitle } from "@sharadox/calendar-web-library/calendar-period";
import { CALENDAR_WORDS, intlLocale, say } from "@sharadox/calendar-web-library/calendar-words";
import type { CalendarToolbarProperties } from "@sharadox/calendar-web-library/calendar-toolbar/type";
import type { CalendarView } from "@sharadox/calendar-web-library/calendar-period/type";
import styles from "./index.module.scss";

const VIEWS: readonly CalendarView[] = ["month", "week", "day", "agenda"];

/**
 * The calendar's toolbar: Today, Previous and Next, the period's name as the heading (read aloud as it changes),
 * the Month, Week, Day and Agenda switch, and Create Event when the application can create.
 *
 * @example
 * <CalendarToolbar locale="en" view={view} date={date} today={today} onViewChange={setView} onDateChange={setDate} />
 */
export function CalendarToolbar({
  locale,
  view,
  date,
  today,
  weekStart = 1,
  onViewChange,
  onDateChange,
  onCreate,
  views = VIEWS,
  className,
}: CalendarToolbarProperties) {
  const words = CALENDAR_WORDS.toolbar;
  return (
    <div role="group" aria-label={say(words.label, locale)} className={classNames(styles.toolbar, className)}>
      <h2 className={styles.title} aria-live="polite">
        {periodTitle(view, date, intlLocale(locale), weekStart)}
      </h2>
      <ButtonGroup className={styles.moves}>
        <Button look="secondary" onClick={() => onDateChange(today)}>
          {say(words.today, locale)}
        </Button>
        <Button
          look="secondary"
          icon="chevron-start"
          aria-label={say(words.previous, locale)}
          className={styles.square}
          onClick={() => onDateChange(periodMove(view, date, -1))}
        >
          <span className={styles.hidden}>{say(words.previous, locale)}</span>
        </Button>
        <Button
          look="secondary"
          icon="chevron-end"
          aria-label={say(words.next, locale)}
          className={styles.square}
          onClick={() => onDateChange(periodMove(view, date, 1))}
        >
          <span className={styles.hidden}>{say(words.next, locale)}</span>
        </Button>
      </ButtonGroup>
      <Tabs
        label={say(words.views, locale)}
        tabs={views.map((value) => ({ value, label: say(words[value], locale) }))}
        value={view}
        onChange={(value) => onViewChange(value as CalendarView)}
        className={styles.views}
      />
      {onCreate && (
        <ButtonGroup className={styles.create}>
          <Button look="primary" icon="plus" onClick={onCreate}>
            {say(words.create, locale)}
          </Button>
        </ButtonGroup>
      )}
    </div>
  );
}
