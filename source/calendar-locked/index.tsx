"use client";
import { Button } from "@sharadox/interface-web-library/button";
import { ButtonGroup } from "@sharadox/interface-web-library/button-group";
import { EmptyState } from "@sharadox/interface-web-library/empty-state";
import { classNames } from "@sharadox/web-library/class-name";
import { CALENDAR_WORDS, say } from "@sharadox/calendar-web-library/calendar-words";
import type { CalendarLockedProperties } from "@sharadox/calendar-web-library/calendar-locked/type";
import styles from "./index.module.scss";

/**
 * What the calendar shows while its data is locked on this device (signed in without a passkey that opens it):
 * "Your Data Is Locked", why, and the two ways to open it, passed in (the unlock itself is the encryption
 * library's). Nothing pretends to be empty.
 *
 * @example
 * <CalendarLocked locale="en" onPasskeyUnlock={unlock} onRecoveryPhraseUse={openPhrase} />
 */
export function CalendarLocked({
  locale,
  onPasskeyUnlock,
  onRecoveryPhraseUse,
  pending = null,
  className,
}: CalendarLockedProperties) {
  const words = CALENDAR_WORDS.locked;
  return (
    <div className={classNames(styles.locked, className)}>
      <EmptyState
        icon="lock"
        headingLevel={2}
        title={say(words.title, locale)}
        description={say(words.description, locale)}
        action={
          <ButtonGroup wrap>
            {onPasskeyUnlock && (
              <Button look="primary" icon="key" pending={pending === "passkey"} onClick={onPasskeyUnlock}>
                {say(words.passkey, locale)}
              </Button>
            )}
            <Button
              look={onPasskeyUnlock ? "secondary" : "primary"}
              icon="shield"
              pending={pending === "recovery-phrase"}
              onClick={onRecoveryPhraseUse}
            >
              {say(words.recoveryPhrase, locale)}
            </Button>
          </ButtonGroup>
        }
      />
    </div>
  );
}
