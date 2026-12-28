"use client";
import { useState, type CSSProperties } from "react";
import { Button } from "@sharadox/interface-web-library/button";
import { ButtonGroup } from "@sharadox/interface-web-library/button-group";
import { Card } from "@sharadox/interface-web-library/card";
import { useToast } from "@sharadox/interface-web-library/toast";
import { classNames } from "@sharadox/web-library/class-name";
import { CALENDAR_WORDS, say } from "@sharadox/calendar-web-library/calendar-words";
import { failureWords } from "@sharadox/calendar-web-library/failure-words";
import type { CalendarRotationNoticeProperties } from "@sharadox/calendar-web-library/calendar-rotation-notice/type";
import styles from "./index.module.scss";

/**
 * The card a calendar shows while it waits for a new key (the folder's `rotation`: a member's account or Access was
 * deleted, so nothing may be added under the key they had). A member who may share gets Someone Left This Folder and
 * Renew Key, with a spinner on the button while it runs and a notification of the result; the others get Waiting for
 * a New Key, and read on.
 *
 * @example
 * {calendar.rotation && (
 *   <CalendarRotationNotice locale="en" calendar={calendar.metadata} {...(calendar.permission.share && { onRenew: () => renew(calendar.id) })} />
 * )}
 */
export function CalendarRotationNotice({ locale, calendar, onRenew, className }: CalendarRotationNoticeProperties) {
  const words = CALENDAR_WORDS.rotation;
  const { notify } = useToast();
  const [pending, setPending] = useState(false);
  const renew = async () => {
    setPending(true);
    try {
      await onRenew!();
      notify(say(words.renewed, locale), "success");
    } catch (error) {
      notify(say(failureWords(error), locale), "error");
    }
    setPending(false);
  };
  return (
    <div className={classNames(styles.notice, className)}>
      <Card
        title={say(onRenew ? words.renewTitle : words.waitingTitle, locale)}
        description={say(onRenew ? words.renewDescription : words.waitingDescription, locale)}
        {...(onRenew && {
          action: (
            <ButtonGroup>
              <Button
                look="primary"
                icon="key"
                pending={pending}
                pendingLabel={say(words.renewing, locale)}
                onClick={() => void renew()}
              >
                {say(words.renew, locale)}
              </Button>
            </ButtonGroup>
          ),
        })}
      >
        <span className={styles.calendar} style={{ "--calendar-color": calendar.color } as CSSProperties}>
          <span className={styles.color} aria-hidden="true" />
          {calendar.name}
        </span>
      </Card>
    </div>
  );
}
