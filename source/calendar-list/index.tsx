"use client";
import { useState, type CSSProperties } from "react";
import { ActionMenu } from "@sharadox/interface-web-library/action-menu";
import { Button } from "@sharadox/interface-web-library/button";
import { ButtonGroup } from "@sharadox/interface-web-library/button-group";
import { Card } from "@sharadox/interface-web-library/card";
import { Checkbox } from "@sharadox/interface-web-library/checkbox";
import { EmptyState } from "@sharadox/interface-web-library/empty-state";
import { StatusBadge } from "@sharadox/interface-web-library/status-badge";
import { useToast } from "@sharadox/interface-web-library/toast";
import { classNames } from "@sharadox/web-library/class-name";
import { CALENDAR_WORDS, say } from "@sharadox/calendar-web-library/calendar-words";
import { CalendarInvitationDialog } from "@sharadox/calendar-web-library/calendar-invitation-dialog";
import type { ActionMenuItem } from "@sharadox/interface-web-library/action-menu/type";
import type { CalendarListItem, CalendarListProperties } from "@sharadox/calendar-web-library/calendar-list/type";
import styles from "./index.module.scss";

/**
 * The calendars' side panel: each calendar with its color, a box (drawn like the interface's checkboxes, filled
 * in the calendar's color) that shows or hides its events at once and flips back if the change fails, its state
 * (Shared, Invitation Pending), and a menu of what this account may do (Rename, Color, Share, Export, Delete, or
 * Accept Invitation, which first shows who shared the calendar and their fingerprint to compare); Add Calendar
 * before the list.
 *
 * @example
 * <CalendarList locale="en" calendars={calendars} onVisibleChange={show} onAdd={add} … />
 */
export function CalendarList({
  locale,
  calendars,
  onVisibleChange,
  onAdd,
  onRename,
  onColor,
  onShare,
  onExport,
  onDelete,
  onAccept,
  className,
}: CalendarListProperties) {
  const words = CALENDAR_WORDS.list;
  const { notify } = useToast();
  // Changes shown before the application answers (and kept until its own value moves): what was asked, from what.
  const [changes, setChanges] = useState<Record<string, { visible: boolean; from: boolean }>>({});
  // The pending calendar whose invitation is looked at (kept while its dialog leaves, so it closes animated).
  const [inviting, setInviting] = useState<{ id: string; open: boolean } | null>(null);
  const invited = calendars.find(({ id }) => id === inviting?.id);
  const visibleOf = (calendar: CalendarListItem) => {
    const change = changes[calendar.id];
    return change && change.from === calendar.visible ? change.visible : calendar.visible;
  };
  const flip = async (calendar: CalendarListItem, visible: boolean) => {
    setChanges((current) => ({ ...current, [calendar.id]: { visible, from: calendar.visible } }));
    let done = false;
    try {
      done = await onVisibleChange(calendar.id, visible);
    } catch {
      done = false;
    }
    if (done) return;
    setChanges((current) => Object.fromEntries(Object.entries(current).filter(([id]) => id !== calendar.id)));
    notify(say(words.visibilityFailed, locale), "error");
  };

  const itemsOf = (calendar: CalendarListItem): ActionMenuItem[] => {
    const share = calendar.canShare ?? true;
    const items: (ActionMenuItem | false)[] = [
      calendar.pending === true &&
        onAccept !== undefined && {
          key: "accept",
          label: say(words.accept, locale),
          icon: "check",
          onSelect: () => setInviting({ id: calendar.id, open: true }),
        },
      share && {
        key: "rename",
        label: say(words.rename, locale),
        icon: "pencil",
        onSelect: () => onRename(calendar.id),
      },
      share && { key: "color", label: say(words.color, locale), icon: "image", onSelect: () => onColor(calendar.id) },
      share && { key: "share", label: say(words.share, locale), icon: "users", onSelect: () => onShare(calendar.id) },
      { key: "export", label: say(words.export, locale), icon: "download", onSelect: () => onExport(calendar.id) },
      (calendar.canDelete ?? true) && {
        key: "delete",
        label: say(CALENDAR_WORDS.common.delete, locale),
        icon: "trash",
        tone: "danger",
        onSelect: () => onDelete(calendar.id),
      },
    ];
    return items.filter((item): item is ActionMenuItem => item !== false);
  };

  return (
    <Card
      title={say(words.title, locale)}
      description={say(words.description, locale)}
      actionPlace="head"
      action={
        <ButtonGroup>
          <Button look="secondary" icon="plus" onClick={onAdd}>
            {say(words.add, locale)}
          </Button>
        </ButtonGroup>
      }
    >
      {calendars.length === 0 ? (
        <EmptyState
          compact
          icon="calendar"
          title={say(words.empty, locale)}
          description={say(words.emptyDescription, locale)}
        />
      ) : (
        <ul className={classNames(styles.list, className)}>
          {calendars.map((calendar) => (
            <li
              key={calendar.id}
              className={styles.calendar}
              style={{ "--calendar-color": calendar.color } as CSSProperties}
            >
              <Checkbox
                label={calendar.name}
                checked={visibleOf(calendar)}
                className={styles.box}
                onChange={(input) => void flip(calendar, input.target.checked)}
              />
              {(calendar.shared || calendar.pending) && (
                <StatusBadge tone={calendar.pending ? "warning" : "neutral"} className={styles.state}>
                  {say(calendar.pending ? words.pending : words.shared, locale)}
                </StatusBadge>
              )}
              <ActionMenu label={words.more[locale](calendar.name)} items={itemsOf(calendar)} />
            </li>
          ))}
        </ul>
      )}
      {onAccept && invited && (
        <CalendarInvitationDialog
          open={inviting!.open}
          locale={locale}
          calendarName={invited.name}
          sharer={invited.sharer ?? null}
          onAccept={() => onAccept(invited.id)}
          onClose={() => setInviting({ id: invited.id, open: false })}
        />
      )}
    </Card>
  );
}
