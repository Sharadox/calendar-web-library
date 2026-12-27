"use client";
import { useId, useRef, useState, type FormEvent } from "react";
import { Button } from "@sharadox/interface-web-library/button";
import { ButtonGroup } from "@sharadox/interface-web-library/button-group";
import { Card } from "@sharadox/interface-web-library/card";
import { Dialog } from "@sharadox/interface-web-library/dialog";
import { Select } from "@sharadox/interface-web-library/select";
import { useToast } from "@sharadox/interface-web-library/toast";
import { CALENDAR_WORDS, say } from "@sharadox/calendar-web-library/calendar-words";
import { failureWords } from "@sharadox/calendar-web-library/failure-words";
import type {
  CalendarImportDialogProperties,
  ImportSummary,
} from "@sharadox/calendar-web-library/calendar-import-dialog/type";
import styles from "./index.module.scss";

const REASONS = CALENDAR_WORDS.import.reason;

/**
 * Importing a calendar file: choose an .ics file (checked at once), pick the calendar it goes into, Import (a
 * spinner, then a notification), then the summary: how many events were imported, and those skipped with their
 * line and why (each `IcsSkipReason` translated, never shown raw).
 *
 * @example
 * <CalendarImportDialog open locale="en" calendars={calendars} onImport={importFile} onClose={close} />
 */
export function CalendarImportDialog(properties: CalendarImportDialogProperties) {
  const { open } = properties;
  // Each opening starts again.
  const [instance, setInstance] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setInstance(instance + 1);
  }
  return <ImportForm key={instance} {...properties} />;
}

function ImportForm({ open, locale, calendars, defaultCalendarId, onImport, onClose }: CalendarImportDialogProperties) {
  const words = CALENDAR_WORDS.import;
  const common = CALENDAR_WORDS.common;
  const { notify } = useToast();
  const input = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [calendarId, setCalendarId] = useState(defaultCalendarId ?? calendars[0]!.id);
  const [pending, setPending] = useState(false);
  const [summary, setSummary] = useState<ImportSummary | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!file) return setInvalid(true);
    if (invalid) return;
    setPending(true);
    let failure: unknown;
    const answer = await onImport(file, calendarId).catch((error: unknown) => {
      failure = error;
      return null;
    });
    setPending(false);
    if (!answer) return notify(say(failureWords(failure), locale), "error");
    notify(words.imported[locale](answer.imported), "success");
    setSummary(answer);
  };

  return (
    <Dialog open={open} onClose={onClose} title={say(words.title, locale)} closeLabel={say(common.close, locale)}>
      {summary ? (
        <div className={styles.body}>
          <Card title={say(words.summary, locale)} description={say(words.summaryDescription, locale)}>
            <div className={styles.summary}>
              <p className={styles.sentence}>{words.imported[locale](summary.imported)}</p>
              {summary.skipped.length > 0 && (
                <>
                  <p className={styles.sentence}>{words.skipped[locale](summary.skipped.length)}</p>
                  <ul className={styles.skipped}>
                    {summary.skipped.map((skip, index) => (
                      <li key={index}>{`${words.line[locale](skip.line)}: ${say(REASONS[skip.reason], locale)}`}</li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </Card>
          <ButtonGroup className={styles.buttons}>
            <Button look="primary" onClick={onClose}>
              {say(common.done, locale)}
            </Button>
          </ButtonGroup>
        </div>
      ) : (
        <form className={styles.body} onSubmit={(event) => void submit(event)} noValidate>
          <div className={styles.file}>
            <label htmlFor={inputId} className={styles.label}>
              {say(words.file, locale)}
            </label>
            <input
              ref={input}
              id={inputId}
              type="file"
              accept=".ics,text/calendar"
              tabIndex={-1}
              className={styles.input}
              onChange={(change) => {
                const chosen = change.target.files?.[0] ?? null;
                setFile(chosen);
                setInvalid(chosen !== null && !chosen.name.toLowerCase().endsWith(".ics"));
              }}
            />
            <div className={styles.choice}>
              <ButtonGroup>
                <Button look="secondary" icon="upload" onClick={() => input.current!.click()}>
                  {say(words.chooseFile, locale)}
                </Button>
              </ButtonGroup>
              <span className={styles.name}>{file ? file.name : say(words.noFile, locale)}</span>
            </div>
            {invalid ? (
              <span className={styles.error} role="alert">
                {say(words.fileInvalid, locale)}
              </span>
            ) : (
              <span className={styles.hint}>{say(words.fileHint, locale)}</span>
            )}
          </div>
          <Select
            label={say(words.target, locale)}
            options={calendars.map(({ id, name }) => ({ value: id, label: name }))}
            value={calendarId}
            onChange={setCalendarId}
          />
          <ButtonGroup wrap className={styles.buttons}>
            <Button look="secondary" onClick={onClose}>
              {say(common.cancel, locale)}
            </Button>
            <Button
              look="primary"
              type="submit"
              icon="download"
              pending={pending}
              pendingLabel={say(words.importing, locale)}
            >
              {say(words.importButton, locale)}
            </Button>
          </ButtonGroup>
        </form>
      )}
    </Dialog>
  );
}
