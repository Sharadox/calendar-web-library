import type { CSSProperties } from "react";
import { Card } from "@sharadox/interface-web-library/card";
import { classNames } from "@sharadox/web-library/class-name";
import { CALENDAR_WORDS } from "@sharadox/calendar-web-library/calendar-words";
import type { EventUnverifiedNoticeProperties } from "@sharadox/calendar-web-library/event-unverified-notice/type";
import styles from "./index.module.scss";

/**
 * The card a calendar shows for its events that failed their check (end-to-end-encryption-web-library's
 * `UnverifiedItem`: signed by no member's key, or a ciphertext that doesn't open): how many "Can't Be Verified", never
 * anything about them, while the rest of the calendar opens as usual.
 *
 * @example
 * {count > 0 && <EventUnverifiedNotice locale="en" calendar={calendar.metadata} count={count} />}
 */
export function EventUnverifiedNotice({ locale, calendar, count, className }: EventUnverifiedNoticeProperties) {
  const words = CALENDAR_WORDS.unverified;
  return (
    <div className={classNames(styles.notice, className)}>
      <Card title={words.title[locale](count)} description={words.description[locale](count)}>
        <span className={styles.calendar} style={{ "--calendar-color": calendar.color } as CSSProperties}>
          <span className={styles.color} aria-hidden="true" />
          {calendar.name}
        </span>
      </Card>
    </div>
  );
}
