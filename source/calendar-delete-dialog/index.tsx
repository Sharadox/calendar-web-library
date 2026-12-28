"use client";
import { useState } from "react";
import { Button } from "@sharadox/interface-web-library/button";
import { ButtonGroup } from "@sharadox/interface-web-library/button-group";
import { Dialog } from "@sharadox/interface-web-library/dialog";
import { useToast } from "@sharadox/interface-web-library/toast";
import { CALENDAR_WORDS, say } from "@sharadox/calendar-web-library/calendar-words";
import { failureWords } from "@sharadox/calendar-web-library/failure-words";
import type { CalendarDeleteDialogProperties } from "@sharadox/calendar-web-library/calendar-delete-dialog/type";
import styles from "./index.module.scss";

/**
 * Asks before a calendar is deleted, saying that its events go with it for everyone it is shared with; Delete shows
 * a spinner, then a notification.
 *
 * @example
 * <CalendarDeleteDialog open locale="en" name="Work" onDelete={remove} onClose={close} />
 */
export function CalendarDeleteDialog({ open, locale, name, onDelete, onClose }: CalendarDeleteDialogProperties) {
  const common = CALENDAR_WORDS.common;
  const { notify } = useToast();
  const [pending, setPending] = useState(false);
  const remove = async () => {
    setPending(true);
    let failure: unknown;
    const done = await onDelete().catch((error: unknown) => {
      failure = error;
      return false;
    });
    setPending(false);
    if (done) {
      notify(say(common.deleted, locale), "success");
      onClose();
    } else notify(say(failureWords(failure), locale), "error");
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={CALENDAR_WORDS.calendarForm.deleteTitle[locale](name)}
      closeLabel={say(common.close, locale)}
    >
      <div className={styles.body}>
        <p className={styles.warning}>{say(CALENDAR_WORDS.calendarForm.deleteWarning, locale)}</p>
        <ButtonGroup wrap className={styles.buttons}>
          <Button look="secondary" onClick={onClose}>
            {say(common.cancel, locale)}
          </Button>
          <Button look="danger" icon="trash" pending={pending} onClick={() => void remove()}>
            {say(common.delete, locale)}
          </Button>
        </ButtonGroup>
      </div>
    </Dialog>
  );
}
