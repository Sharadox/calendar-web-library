"use client";
import { useState } from "react";
import { Button } from "@sharadox/interface-web-library/button";
import { ButtonGroup } from "@sharadox/interface-web-library/button-group";
import { Card } from "@sharadox/interface-web-library/card";
import { Dialog } from "@sharadox/interface-web-library/dialog";
import { SkeletonValue } from "@sharadox/interface-web-library/skeleton-value";
import { useToast } from "@sharadox/interface-web-library/toast";
import { CALENDAR_WORDS, say } from "@sharadox/calendar-web-library/calendar-words";
import { failureWords } from "@sharadox/calendar-web-library/failure-words";
import { FingerprintText } from "@sharadox/calendar-web-library/fingerprint-text";
import type { CalendarInvitationDialogProperties } from "@sharadox/calendar-web-library/calendar-invitation-dialog/type";
import styles from "./index.module.scss";

/**
 * Accepting a shared calendar, end to end: who shared it (their Name and Identifier) and their fingerprint (8
 * groups of 4, with a copy button), with a sentence asking the person to compare it with the one the sharer reads
 * them before accepting; then Cancel and Accept (a spinner, then a notification). While the sharer is read, their
 * place waits and Accept can't be pressed.
 *
 * @example
 * <CalendarInvitationDialog open locale="en" calendarName="Family" sharer={sharer} onAccept={accept} onClose={close} />
 */
export function CalendarInvitationDialog({
  open,
  locale,
  calendarName,
  sharer,
  onAccept,
  onClose,
}: CalendarInvitationDialogProperties) {
  const words = CALENDAR_WORDS.invitation;
  const common = CALENDAR_WORDS.common;
  const { notify } = useToast();
  const [pending, setPending] = useState(false);
  const accept = async () => {
    setPending(true);
    let failure: unknown;
    const done = await onAccept().catch((error: unknown) => {
      failure = error;
      return false;
    });
    setPending(false);
    if (done) {
      notify(say(words.accepted, locale), "success");
      onClose();
    } else notify(say(failureWords(failure), locale), "error");
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={words.title[locale](calendarName)}
      closeLabel={say(common.close, locale)}
    >
      <div className={styles.body}>
        <Card title={say(words.sharedBy, locale)} description={say(words.sharedByDescription, locale)}>
          {sharer ? (
            <div className={styles.sharer}>
              <div className={styles.who}>
                {sharer.name && <span className={styles.name}>{sharer.name}</span>}
                <span className={styles.identifier}>{sharer.identifier}</span>
              </div>
              <FingerprintText
                locale={locale}
                label={words.fingerprintOf[locale](sharer.name || sharer.identifier)}
                fingerprint={sharer.fingerprint}
              />
              <p className={styles.sentence}>{words.compare[locale](sharer.name || sharer.identifier)}</p>
            </div>
          ) : (
            <SkeletonValue label={say(words.reading, locale)} width="24ch" />
          )}
        </Card>
        <ButtonGroup wrap className={styles.buttons}>
          <Button look="secondary" onClick={onClose}>
            {say(common.cancel, locale)}
          </Button>
          <Button
            look="primary"
            icon="check"
            pending={pending}
            disabled={sharer === null}
            onClick={() => void accept()}
          >
            {say(words.accept, locale)}
          </Button>
        </ButtonGroup>
      </div>
    </Dialog>
  );
}
