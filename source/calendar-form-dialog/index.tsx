"use client";
import { useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { Button } from "@sharadox/interface-web-library/button";
import { ButtonGroup } from "@sharadox/interface-web-library/button-group";
import { Dialog } from "@sharadox/interface-web-library/dialog";
import { EncryptionBadge } from "@sharadox/interface-web-library/encryption-badge";
import { ENCRYPTION_BADGE_WORDS } from "@sharadox/interface-web-library/encryption-badge-words";
import { TextArea } from "@sharadox/interface-web-library/text-area";
import { TextField } from "@sharadox/interface-web-library/text-field";
import { useToast } from "@sharadox/interface-web-library/toast";
import { CALENDAR_COLORS, colorName } from "@sharadox/calendar-web-library/calendar-color";
import { CALENDAR_WORDS, say } from "@sharadox/calendar-web-library/calendar-words";
import { failureWords } from "@sharadox/calendar-web-library/failure-words";
import type {
  CalendarDetails,
  CalendarFormDialogProperties,
} from "@sharadox/calendar-web-library/calendar-form-dialog/type";
import styles from "./index.module.scss";

/**
 * Add Calendar or Edit Calendar, in a dialog: its Name (required), its Color (swatches, read aloud by name) and its
 * Description, all end-to-end encrypted (the folder's metadata), each with its encryption badge. Save
 * shows a spinner, then a notification.
 *
 * @example
 * <CalendarFormDialog open locale="en" mode="add" onSave={create} onClose={close} />
 */
export function CalendarFormDialog(properties: CalendarFormDialogProperties) {
  const { open } = properties;
  // Each opening starts again from the value given.
  const [instance, setInstance] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setInstance(instance + 1);
  }
  return <CalendarForm key={instance} {...properties} />;
}

function CalendarForm({
  open,
  locale,
  mode,
  value,
  onSave,
  onClose,
  encryptionWords = ENCRYPTION_BADGE_WORDS[locale],
}: CalendarFormDialogProperties) {
  const words = CALENDAR_WORDS.calendarForm;
  const common = CALENDAR_WORDS.common;
  const { notify } = useToast();
  const [details, setDetails] = useState<CalendarDetails>(
    () => value ?? { name: "", color: CALENDAR_COLORS[0]!.value, description: "" },
  );
  const [touched, setTouched] = useState(false);
  const [pending, setPending] = useState(false);
  const nameMissing = details.name.trim() === "";
  const colors = CALENDAR_COLORS.some((color) => color.value === details.color.toLowerCase())
    ? CALENDAR_COLORS.map((color) => color.value)
    : [...CALENDAR_COLORS.map((color) => color.value), details.color];
  const marked = (name: string, children: ReactNode) => (
    <div className={styles.field} data-field={name}>
      <div className={styles.control}>{children}</div>
      <div className={styles.protection}>
        <EncryptionBadge kind="end-to-end" words={encryptionWords} compact />
      </div>
    </div>
  );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (nameMissing) return;
    setPending(true);
    let failure: unknown;
    const done = await onSave({ ...details, name: details.name.trim() }).catch((error: unknown) => {
      failure = error;
      return false;
    });
    setPending(false);
    if (done) {
      notify(say(common.saved, locale), "success");
      onClose();
    } else notify(say(failureWords(failure), locale), "error");
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={say(mode === "add" ? words.addTitle : words.editTitle, locale)}
      closeLabel={say(common.close, locale)}
    >
      <form className={styles.form} onSubmit={(event) => void submit(event)} noValidate>
        {marked(
          "name",
          <TextField
            label={say(words.name, locale)}
            value={details.name}
            error={touched && nameMissing ? say(words.nameRequired, locale) : null}
            onChange={(input) => {
              setTouched(true);
              setDetails({ ...details, name: input.target.value });
            }}
          />,
        )}
        {marked(
          "color",
          <div role="radiogroup" aria-label={say(words.color, locale)} className={styles.colors}>
            <span className={styles.legend} aria-hidden="true">
              {say(words.color, locale)}
            </span>
            <div className={styles.swatches}>
              {colors.map((color) => (
                <label key={color} className={styles.swatch} style={{ "--swatch-color": color } as CSSProperties}>
                  <input
                    type="radio"
                    name="color"
                    value={color}
                    aria-label={colorName(color, locale)}
                    checked={details.color === color}
                    onChange={() => setDetails({ ...details, color })}
                    className={styles.radio}
                  />
                </label>
              ))}
            </div>
          </div>,
        )}
        {marked(
          "description",
          <TextArea
            label={say(words.description, locale)}
            value={details.description}
            rows={3}
            onChange={(input) => setDetails({ ...details, description: input.target.value })}
          />,
        )}
        <ButtonGroup wrap className={styles.buttons}>
          <Button look="secondary" onClick={onClose}>
            {say(common.cancel, locale)}
          </Button>
          <Button look="primary" type="submit" pending={pending} pendingLabel={say(common.saving, locale)}>
            {say(common.save, locale)}
          </Button>
        </ButtonGroup>
      </form>
    </Dialog>
  );
}
