"use client";
import { useState, type FormEvent, type ReactNode } from "react";
import { addDays } from "@sharadox/interface-web-library/calendar-date";
import { Button } from "@sharadox/interface-web-library/button";
import { ButtonGroup } from "@sharadox/interface-web-library/button-group";
import { Checkbox } from "@sharadox/interface-web-library/checkbox";
import { DateField } from "@sharadox/interface-web-library/date-field";
import { DateTimeField } from "@sharadox/interface-web-library/date-time-field";
import { Dialog } from "@sharadox/interface-web-library/dialog";
import { EncryptionBadge } from "@sharadox/interface-web-library/encryption-badge";
import { ENCRYPTION_BADGE_WORDS } from "@sharadox/interface-web-library/encryption-badge-words";
import { NumberField } from "@sharadox/interface-web-library/number-field";
import { Section } from "@sharadox/interface-web-library/section";
import { Select } from "@sharadox/interface-web-library/select";
import { TextArea } from "@sharadox/interface-web-library/text-area";
import { TextField } from "@sharadox/interface-web-library/text-field";
import { useToast } from "@sharadox/interface-web-library/toast";
import { zonedParts, zonedTime } from "@sharadox/time-web-library/zoned-time";
import { CALENDAR_WORDS, intlLocale, say } from "@sharadox/calendar-web-library/calendar-words";
import { failureWords } from "@sharadox/calendar-web-library/failure-words";
import { nextReminder, REMINDER_OFFSETS, reminderText } from "@sharadox/calendar-web-library/reminder-offset";
import { REPEAT_WEEKDAYS, repeatChoice, repeatRule, weekdayCode } from "@sharadox/calendar-web-library/repeat-rule";
import { TimeZoneSelect } from "@sharadox/calendar-web-library/time-zone-select";
import type { CalendarText } from "@sharadox/calendar-web-library/calendar-words/type";
import type { EncryptionKind } from "@sharadox/interface-web-library/encryption-badge/type";
import type {
  EventDraft,
  EventEditScope,
  EventEditorProperties,
  EventGuest,
} from "@sharadox/calendar-web-library/event-editor/type";
import type {
  RepeatChoice,
  RepeatFrequency,
  RepeatPreset,
  RepeatWeekday,
} from "@sharadox/calendar-web-library/repeat-rule/type";
import styles from "./index.module.scss";

/** A simple email check: something, an at sign, a domain with a dot. */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** A Monday, to name the days of the week. */
const MONDAY = "2027-07-05";
const FREQUENCY_WORDS = { DAILY: "unitDay", WEEKLY: "unitWeek", MONTHLY: "unitMonth", YEARLY: "unitYear" } as const;

/** What the form holds while it is edited: the times as the wall clock of the event's time zone shows them. */
interface FormState {
  title: string;
  place: string;
  notes: string;
  guests: EventGuest[];
  allDay: boolean;
  /** Timed: `yyyy-mm-ddThh:mm` on the wall clock ("" while incomplete). */
  startMoment: string;
  endMoment: string;
  /** All day: dates, the last one included. */
  startDate: string;
  endDate: string;
  timeZone: string;
  repeat: RepeatChoice;
  reminders: number[];
  folderId: string;
}

const moment = (instant: string, timeZone: string) => {
  const { date, minutes } = zonedParts(new Date(instant), timeZone);
  return `${date}T${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
};

/** The form's first state from the event. */
function formOf(event: EventDraft): FormState {
  const startMoment = event.allDay ? `${event.start}T09:00` : moment(event.start, event.timeZone);
  const endMoment = event.allDay ? `${addDays(event.end, -1)}T10:00` : moment(event.end, event.timeZone);
  return {
    title: event.title,
    place: event.place,
    notes: event.notes,
    guests: event.guests,
    allDay: event.allDay,
    startMoment,
    endMoment,
    startDate: event.allDay ? event.start : startMoment.slice(0, 10),
    endDate: event.allDay ? addDays(event.end, -1) : endMoment.slice(0, 10),
    timeZone: event.timeZone,
    repeat: repeatChoice(event.rule, startMoment.slice(0, 10)),
    reminders: event.reminders,
    folderId: event.folderId,
  };
}

/** The first day of the event, as the form shows it. */
const startDay = (form: FormState) => (form.allDay ? form.startDate : form.startMoment.slice(0, 10));

/** What is wrong with the form, field by field. */
function problemsOf(form: FormState) {
  const words = CALENDAR_WORDS.editor;
  const problems: { start?: CalendarText; end?: CalendarText; days?: CalendarText } = {};
  const [start, end] = form.allDay ? [form.startDate, form.endDate] : [form.startMoment, form.endMoment];
  if (!start) problems.start = words.dateMissing;
  if (!end) problems.end = words.dateMissing;
  if (start && end && (form.allDay ? end < start : end <= start)) problems.end = words.endBeforeStart;
  if (form.repeat.preset === "custom" && form.repeat.frequency === "WEEKLY" && form.repeat.days.length === 0)
    problems.days = words.repeatDaysRequired;
  return problems;
}

/** The event the form describes. */
function draftOf(form: FormState): EventDraft {
  const instant = (local: string) => zonedTime(local.slice(0, 10), local.slice(11), form.timeZone).toISOString();
  return {
    title: form.title,
    place: form.place,
    notes: form.notes,
    guests: form.guests,
    allDay: form.allDay,
    start: form.allDay ? form.startDate : instant(form.startMoment),
    end: form.allDay ? addDays(form.endDate, 1) : instant(form.endMoment),
    timeZone: form.timeZone,
    rule: repeatRule(form.repeat, startDay(form)),
    reminders: form.reminders,
    folderId: form.folderId,
  };
}

/**
 * The event editor, in a dialog: Title, Place, Notes and Guests (end-to-end encrypted); All Day, Starts, Ends, Time
 * Zone, Repeat and Reminders (readable, so reminders can be sent: marked Not Encrypted with that reason, Reminders
 * with its own: reminder emails show only the time); and its
 * Calendar. Every field carries its encryption badge (interface-web-library's `EncryptionBadge`, compact, beside it). Errors show as soon as a value is wrong; Save and
 * Delete show a spinner, then a notification. A repeating event asks This Event or All Events first.
 * `renderReminder` shows a site's own content under each reminder row (given its offset and place).
 *
 * @example
 * <EventEditor open locale="en" event={draft} existing={false} calendars={calendars} onSave={save} onClose={close} />
 */
export function EventEditor(properties: EventEditorProperties) {
  const { open } = properties;
  // Each opening starts again from the event given.
  const [instance, setInstance] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setInstance(instance + 1);
  }
  return <EditorForm key={instance} {...properties} />;
}

function EditorForm({
  open,
  locale,
  event,
  existing,
  recurring = false,
  calendars,
  timeZones,
  today,
  weekStart = 1,
  onSave,
  onDelete,
  onClose,
  readOnly = false,
  notice,
  renderReminder,
  encryptionWords = ENCRYPTION_BADGE_WORDS[locale],
}: EventEditorProperties) {
  const words = CALENDAR_WORDS.editor;
  const common = CALENDAR_WORDS.common;
  const { notify } = useToast();
  const [form, setForm] = useState(() => formOf(event));
  const [importedRule] = useState(() => (form.repeat.preset === "kept" ? form.repeat.kept : null));
  const [tried, setTried] = useState(false);
  const [guestEmail, setGuestEmail] = useState("");
  const [guestError, setGuestError] = useState<string | null>(null);
  const [step, setStep] = useState<"form" | "save" | "delete">("form");
  const [pending, setPending] = useState<"save" | "delete" | null>(null);

  const language = intlLocale(locale);
  const change = (next: Partial<FormState>) => setForm((current) => ({ ...current, ...next }));
  const problems = problemsOf(form);
  const shown = (problem?: CalendarText) => (problem ? say(problem, locale) : null);
  const reason = say(CALENDAR_WORDS.protection.notEncryptedReason, locale);
  const marked = (name: string, kind: EncryptionKind, children: ReactNode, why?: string) => (
    <div className={styles.field} data-field={name}>
      <div className={styles.control}>{children}</div>
      <div className={styles.protection}>
        {kind === "none" ? (
          <EncryptionBadge kind="none" reason={why!} words={encryptionWords} compact />
        ) : (
          <EncryptionBadge kind="end-to-end" words={encryptionWords} compact />
        )}
      </div>
    </div>
  );

  const run = async (kind: "save" | "delete", scope: EventEditScope | null) => {
    setPending(kind);
    let done = false;
    let failure: unknown;
    try {
      done = kind === "save" ? await onSave(draftOf(form), scope) : await onDelete!(scope);
    } catch (error) {
      failure = error;
    }
    setPending(null);
    setStep("form");
    if (done) {
      notify(say(kind === "save" ? common.saved : common.deleted, locale), "success");
      onClose();
    } else notify(say(failureWords(failure), locale), "error");
  };
  const submit = (formEvent: FormEvent) => {
    formEvent.preventDefault();
    if (readOnly) return;
    setTried(true);
    if (Object.keys(problems).length > 0) return;
    if (existing && recurring) setStep("save");
    else void run("save", null);
  };
  const remove = () => {
    if (recurring) setStep("delete");
    else void run("delete", null);
  };

  const addGuest = () => {
    const email = guestEmail.trim();
    if (!email) return;
    if (!EMAIL.test(email)) return setGuestError(say(words.guestInvalid, locale));
    if (form.guests.some((guest) => guest.email.toLowerCase() === email.toLowerCase()))
      return setGuestError(say(words.guestTwice, locale));
    change({ guests: [...form.guests, { name: "", email }] });
    setGuestEmail("");
  };

  const dateWords = {
    chooseDate: say(words.chooseDate, locale),
    previousMonth: say(words.previousMonth, locale),
    nextMonth: say(words.nextMonth, locale),
  };
  const first = startDay(form) || MONDAY;
  const dayName = (code: RepeatWeekday) =>
    new Intl.DateTimeFormat(language, { weekday: "long", timeZone: "UTC" }).format(
      new Date(`${addDays(MONDAY, REPEAT_WEEKDAYS.indexOf(code))}T00:00:00Z`),
    );
  const presets: { value: RepeatPreset; label: string }[] = [
    { value: "none", label: say(words.repeatNone, locale) },
    { value: "daily", label: say(words.repeatDaily, locale) },
    { value: "weekly", label: words.repeatWeekly[locale](dayName(weekdayCode(first))) },
    { value: "monthly", label: words.repeatMonthly[locale](Number(first.slice(8))) },
    {
      value: "yearly",
      label: words.repeatYearly[locale](
        new Intl.DateTimeFormat(language, { day: "numeric", month: "long", timeZone: "UTC" }).format(
          new Date(`${first}T00:00:00Z`),
        ),
      ),
    },
    { value: "weekdays", label: say(words.repeatWeekdays, locale) },
    { value: "custom", label: say(words.repeatCustom, locale) },
    ...(importedRule ? [{ value: "kept" as const, label: say(words.repeatKept, locale) }] : []),
  ];
  const week = [...REPEAT_WEEKDAYS.slice((weekStart + 6) % 7), ...REPEAT_WEEKDAYS.slice(0, (weekStart + 6) % 7)];
  const reminderOptions = (current: number) =>
    [...new Set([...REMINDER_OFFSETS, current])]
      .toSorted((first, second) => first - second)
      .map((offset) => ({ value: String(offset), label: reminderText(offset, locale) }));

  const asked = step as "save" | "delete";
  const scope = step !== "form" && (
    <div className={styles.scope}>
      <p className={styles.sentence}>{say(words.scopeDescription, locale)}</p>
      <ButtonGroup wrap className={styles.buttons}>
        <Button look="secondary" onClick={() => setStep("form")}>
          {say(common.cancel, locale)}
        </Button>
        <Button
          look={step === "delete" ? "danger" : "secondary"}
          pending={pending !== null}
          onClick={() => void run(asked, "this")}
        >
          {say(words.scopeThis, locale)}
        </Button>
        <Button
          look={step === "delete" ? "danger" : "primary"}
          pending={pending !== null}
          onClick={() => void run(asked, "all")}
        >
          {say(words.scopeAll, locale)}
        </Button>
      </ButtonGroup>
    </div>
  );

  return (
    <Dialog
      open={open}
      onClose={onClose}
      wide
      closeLabel={say(common.close, locale)}
      title={say(
        step === "save"
          ? words.scopeSaveTitle
          : step === "delete"
            ? words.scopeDeleteTitle
            : existing
              ? words.editTitle
              : words.createTitle,
        locale,
      )}
    >
      {scope || (
        <form className={styles.form} onSubmit={submit} noValidate>
          {notice}
          <fieldset className={styles.editable} disabled={readOnly}>
            <Section level={3} title={say(words.what, locale)} description={say(words.whatDescription, locale)}>
              <div className={styles.fields}>
                {marked(
                  "title",
                  "end-to-end",
                  <TextField
                    label={say(words.title, locale)}
                    value={form.title}
                    onChange={(input) => change({ title: input.target.value })}
                  />,
                )}
                {marked(
                  "place",
                  "end-to-end",
                  <TextField
                    label={say(words.place, locale)}
                    value={form.place}
                    onChange={(input) => change({ place: input.target.value })}
                  />,
                )}
                {marked(
                  "notes",
                  "end-to-end",
                  <TextArea
                    label={say(words.notes, locale)}
                    value={form.notes}
                    rows={3}
                    onChange={(input) => change({ notes: input.target.value })}
                  />,
                )}
                {marked(
                  "guests",
                  "end-to-end",
                  <div className={styles.list}>
                    <div className={styles.adding}>
                      <TextField
                        type="email"
                        label={say(words.guestEmail, locale)}
                        value={guestEmail}
                        error={guestError}
                        onChange={(input) => {
                          setGuestEmail(input.target.value);
                          setGuestError(null);
                        }}
                        onKeyDown={(key) => {
                          if (key.key !== "Enter") return;
                          key.preventDefault();
                          addGuest();
                        }}
                      />
                      <ButtonGroup>
                        <Button look="secondary" icon="plus" onClick={addGuest}>
                          {say(words.guestAdd, locale)}
                        </Button>
                      </ButtonGroup>
                    </div>
                    {form.guests.length > 0 && (
                      <ul className={styles.items} aria-label={say(words.guests, locale)}>
                        {form.guests.map((guest) => (
                          <li key={guest.email} className={styles.item}>
                            <span className={styles.guest}>
                              {guest.name && <span className={styles.name}>{guest.name}</span>}
                              <span className={styles.email}>{guest.email}</span>
                            </span>
                            <ButtonGroup>
                              <Button
                                look="plain"
                                icon="trash"
                                aria-label={words.guestRemove[locale](guest.name || guest.email)}
                                onClick={() => change({ guests: form.guests.filter((other) => other !== guest) })}
                              >
                                {say(common.remove, locale)}
                              </Button>
                            </ButtonGroup>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>,
                )}
              </div>
            </Section>

            <Section level={3} title={say(words.when, locale)} description={say(words.whenDescription, locale)}>
              <div className={styles.fields}>
                {marked(
                  "all-day",
                  "none",
                  <Checkbox
                    label={say(words.allDay, locale)}
                    checked={form.allDay}
                    onChange={(input) =>
                      change(
                        input.target.checked
                          ? {
                              allDay: true,
                              startDate: form.startMoment.slice(0, 10),
                              endDate: form.endMoment.slice(0, 10),
                            }
                          : {
                              allDay: false,
                              startMoment: `${form.startDate}T${form.startMoment.slice(11) || "09:00"}`,
                              endMoment: `${form.endDate}T${form.endMoment.slice(11) || "10:00"}`,
                            },
                      )
                    }
                  />,
                  reason,
                )}
                {form.allDay ? (
                  <>
                    {marked(
                      "start",
                      "none",
                      <DateField
                        label={say(words.starts, locale)}
                        words={dateWords}
                        locale={language}
                        value={form.startDate}
                        onChange={(startDate) => change({ startDate })}
                        weekStart={weekStart}
                        today={today}
                        error={tried ? shown(problems.start) : null}
                      />,
                      reason,
                    )}
                    {marked(
                      "end",
                      "none",
                      <DateField
                        label={say(words.ends, locale)}
                        words={dateWords}
                        locale={language}
                        value={form.endDate}
                        onChange={(endDate) => change({ endDate })}
                        weekStart={weekStart}
                        today={today}
                        error={problems.end === words.endBeforeStart || tried ? shown(problems.end) : null}
                      />,
                      reason,
                    )}
                  </>
                ) : (
                  <>
                    {marked(
                      "start",
                      "none",
                      <DateTimeField
                        label={say(words.starts, locale)}
                        timeLabel={say(words.startTime, locale)}
                        words={dateWords}
                        locale={language}
                        value={form.startMoment}
                        onChange={(startMoment) => change({ startMoment })}
                        weekStart={weekStart}
                        today={today}
                        error={tried ? shown(problems.start) : null}
                      />,
                      reason,
                    )}
                    {marked(
                      "end",
                      "none",
                      <DateTimeField
                        label={say(words.ends, locale)}
                        timeLabel={say(words.endTime, locale)}
                        words={dateWords}
                        locale={language}
                        value={form.endMoment}
                        onChange={(endMoment) => change({ endMoment })}
                        weekStart={weekStart}
                        today={today}
                        error={problems.end === words.endBeforeStart || tried ? shown(problems.end) : null}
                      />,
                      reason,
                    )}
                  </>
                )}
                {marked(
                  "time-zone",
                  "none",
                  <TimeZoneSelect
                    locale={locale}
                    label={say(words.timeZone, locale)}
                    value={form.timeZone}
                    onChange={(timeZone) => change({ timeZone })}
                    timeZones={timeZones}
                  />,
                  reason,
                )}
                {marked(
                  "repeat",
                  "none",
                  <div className={styles.list}>
                    <Select
                      label={say(words.repeat, locale)}
                      options={presets}
                      value={form.repeat.preset}
                      onChange={(preset) =>
                        change({ repeat: { ...form.repeat, preset: preset as RepeatPreset, kept: importedRule ?? "" } })
                      }
                    />
                    {form.repeat.preset === "custom" && (
                      <div className={styles.custom}>
                        <div className={styles.adding}>
                          <NumberField
                            label={say(words.repeatEvery, locale)}
                            words={{ decrease: say(words.decrease, locale), increase: say(words.increase, locale) }}
                            locale={language}
                            min={1}
                            value={form.repeat.interval}
                            onChange={(interval) => change({ repeat: { ...form.repeat, interval: interval ?? 1 } })}
                          />
                          <Select
                            label={say(words.repeatUnit, locale)}
                            options={(Object.keys(FREQUENCY_WORDS) as RepeatFrequency[]).map((frequency) => ({
                              value: frequency,
                              label: say(words[FREQUENCY_WORDS[frequency]], locale),
                            }))}
                            value={form.repeat.frequency}
                            onChange={(frequency) =>
                              change({ repeat: { ...form.repeat, frequency: frequency as RepeatFrequency } })
                            }
                          />
                        </div>
                        {form.repeat.frequency === "WEEKLY" && (
                          <fieldset className={styles.days}>
                            <legend className={styles.legend}>{say(words.repeatOn, locale)}</legend>
                            <div className={styles.dayChoices}>
                              {week.map((code) => (
                                <Checkbox
                                  key={code}
                                  label={dayName(code)}
                                  checked={form.repeat.days.includes(code)}
                                  onChange={(input) =>
                                    change({
                                      repeat: {
                                        ...form.repeat,
                                        days: input.target.checked
                                          ? [...form.repeat.days, code]
                                          : form.repeat.days.filter((day) => day !== code),
                                      },
                                    })
                                  }
                                />
                              ))}
                            </div>
                            {problems.days && (
                              <span className={styles.error} role="alert">
                                {say(problems.days, locale)}
                              </span>
                            )}
                          </fieldset>
                        )}
                      </div>
                    )}
                  </div>,
                  reason,
                )}
                {marked(
                  "reminders",
                  "none",
                  <fieldset className={styles.list}>
                    <legend className={styles.legend}>{say(words.reminders, locale)}</legend>
                    {form.reminders.length === 0 && (
                      <p className={styles.sentence}>{say(words.remindersNone, locale)}</p>
                    )}
                    {form.reminders.map((offset, index) => (
                      <div key={index} className={styles.reminder} data-reminder={index}>
                        <div className={styles.adding}>
                          <Select
                            label={`${say(words.reminder, locale)} ${index + 1}`}
                            options={reminderOptions(offset)}
                            value={String(offset)}
                            onChange={(value) =>
                              change({
                                reminders: form.reminders.map((other, at) => (at === index ? Number(value) : other)),
                              })
                            }
                          />
                          <ButtonGroup>
                            <Button
                              look="plain"
                              icon="trash"
                              aria-label={say(words.reminderRemove, locale)}
                              onClick={() => change({ reminders: form.reminders.filter((_, at) => at !== index) })}
                            >
                              {say(common.remove, locale)}
                            </Button>
                          </ButtonGroup>
                        </div>
                        {renderReminder?.(offset, index)}
                      </div>
                    ))}
                    <ButtonGroup>
                      <Button
                        look="secondary"
                        icon="bell"
                        onClick={() => change({ reminders: [...form.reminders, nextReminder(form.reminders)] })}
                      >
                        {say(words.reminderAdd, locale)}
                      </Button>
                    </ButtonGroup>
                  </fieldset>,
                  say(CALENDAR_WORDS.protection.reminderReason, locale),
                )}
              </div>
            </Section>

            {marked(
              "calendar",
              "none",
              <Select
                label={say(words.calendar, locale)}
                options={calendars.map(({ id, name }) => ({ value: id, label: name }))}
                value={form.folderId}
                onChange={(folderId) => change({ folderId })}
              />,
              say(CALENDAR_WORDS.protection.calendarReason, locale),
            )}
          </fieldset>

          <ButtonGroup wrap className={styles.buttons}>
            {existing && onDelete && (
              <Button look="danger" icon="trash" pending={pending === "delete"} disabled={readOnly} onClick={remove}>
                {say(common.delete, locale)}
              </Button>
            )}
            <Button look="secondary" onClick={onClose}>
              {say(common.cancel, locale)}
            </Button>
            <Button
              look="primary"
              type="submit"
              pending={pending === "save"}
              pendingLabel={say(common.saving, locale)}
              disabled={readOnly}
            >
              {say(common.save, locale)}
            </Button>
          </ButtonGroup>
        </form>
      )}
    </Dialog>
  );
}
