"use client";
import { useId, useState, type FormEvent } from "react";
import { Icon } from "@sharadox/icon-web-library/icon";
import { Button } from "@sharadox/interface-web-library/button";
import { ButtonGroup } from "@sharadox/interface-web-library/button-group";
import { Card } from "@sharadox/interface-web-library/card";
import { Checkbox } from "@sharadox/interface-web-library/checkbox";
import { Dialog } from "@sharadox/interface-web-library/dialog";
import { Section } from "@sharadox/interface-web-library/section";
import { StatusBadge } from "@sharadox/interface-web-library/status-badge";
import { TextField } from "@sharadox/interface-web-library/text-field";
import { useToast } from "@sharadox/interface-web-library/toast";
import { FingerprintText } from "@sharadox/calendar-web-library/fingerprint-text";
import { CALENDAR_WORDS, say } from "@sharadox/calendar-web-library/calendar-words";
import { failureWords } from "@sharadox/calendar-web-library/failure-words";
import type { CalendarLocale } from "@sharadox/calendar-web-library/calendar-words/type";
import type {
  CalendarMember,
  CalendarShareDialogProperties,
  ShareAccount,
  SharePermissions,
} from "@sharadox/calendar-web-library/calendar-share-dialog/type";
import styles from "./index.module.scss";

const NONE: SharePermissions = { write: false, delete: false, share: false };
const KINDS = ["write", "delete", "share"] as const;
const same = (first: SharePermissions, second: SharePermissions) => KINDS.every((kind) => first[kind] === second[kind]);

/** Read (always on: it is holding the key), then Write, Delete and Share as checkboxes. */
function PermissionBoxes({
  locale,
  permissions,
  onChange,
  label,
}: {
  locale: CalendarLocale;
  permissions: SharePermissions;
  onChange: (permissions: SharePermissions) => void;
  label: string;
}) {
  const words = CALENDAR_WORDS.share;
  return (
    <fieldset className={styles.permissions} aria-label={label}>
      <legend className={styles.legend}>{say(words.permissions, locale)}</legend>
      <div className={styles.boxes}>
        <Checkbox label={say(words.read, locale)} checked disabled readOnly />
        {KINDS.map((kind) => (
          <Checkbox
            key={kind}
            label={say(words[kind], locale)}
            checked={permissions[kind]}
            onChange={(input) => onChange({ ...permissions, [kind]: input.target.checked })}
          />
        ))}
      </div>
    </fieldset>
  );
}

/**
 * Sharing a calendar, end to end: find an account by its Identifier (never by email), compare its fingerprint (8
 * groups of 4) with the one its owner reads out, choose what it may do (Read always; Write, Delete, Share), with
 * the warning that it will read everything in the calendar. Under it every member with their fingerprint, their
 * state (Owner, You, Invitation Pending), their permissions (changed at once, back if refused) and Remove, which
 * first explains the key's rotation. Without the share permission, only the members show.
 *
 * @example
 * <CalendarShareDialog open locale="en" calendarName="Family" members={members} canShare onFind={find} … />
 */
export function CalendarShareDialog({
  open,
  locale,
  calendarName,
  members,
  canShare,
  onFind,
  onShare,
  onMemberSet,
  onMemberRemove,
  onClose,
}: CalendarShareDialogProperties) {
  const words = CALENDAR_WORDS.share;
  const common = CALENDAR_WORDS.common;
  const { notify } = useToast();
  const [identifier, setIdentifier] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [found, setFound] = useState<ShareAccount | null>(null);
  const [permissions, setPermissions] = useState<SharePermissions>(NONE);
  const [pending, setPending] = useState<"find" | "share" | null>(null);
  // Changes shown before the application answers, kept until its own value moves.
  const [changes, setChanges] = useState<Record<string, { permissions: SharePermissions; from: SharePermissions }>>({});
  const [removing, setRemoving] = useState<Record<string, true>>({});
  const [asking, setAsking] = useState<string | null>(null);
  const foundId = useId();
  const foundName = found ? (found.name ?? found.identifier) : "";

  const attempt = async <Answer,>(run: () => Promise<Answer>, fallback: Answer) => {
    try {
      return await run();
    } catch (error) {
      notify(say(failureWords(error), locale), "error");
      return fallback;
    }
  };
  const find = async (event: FormEvent) => {
    event.preventDefault();
    const wanted = identifier.trim();
    if (!wanted) return;
    setPending("find");
    const account = await attempt(() => onFind(wanted), undefined);
    setPending(null);
    if (account === undefined) return;
    setNotFound(account === null);
    setFound(account);
    setPermissions(NONE);
  };
  const shareWith = async (account: ShareAccount) => {
    setPending("share");
    const done = await attempt(() => onShare(account, permissions), null);
    setPending(null);
    if (done) {
      notify(say(words.shared, locale), "success");
      setFound(null);
      setIdentifier("");
    } else if (done === false) notify(say(common.failed, locale), "error");
  };
  const permissionsOf = (member: CalendarMember) => {
    const change = changes[member.id];
    return change && same(change.from, member.permissions) ? change.permissions : member.permissions;
  };
  const forget = <Value,>(record: Record<string, Value>, id: string) =>
    Object.fromEntries(Object.entries(record).filter(([key]) => key !== id)) as Record<string, Value>;
  const setMember = async (member: CalendarMember, next: SharePermissions) => {
    setChanges((current) => ({ ...current, [member.id]: { permissions: next, from: member.permissions } }));
    const done = await attempt(() => onMemberSet(member.id, next), null);
    if (done) return notify(say(common.saved, locale), "success");
    setChanges((current) => forget(current, member.id));
    if (done === false) notify(say(common.failed, locale), "error");
  };
  const removeMember = async (member: CalendarMember) => {
    setAsking(null);
    setRemoving((current) => ({ ...current, [member.id]: true }));
    const done = await attempt(() => onMemberRemove(member.id), null);
    if (done) return notify(say(words.removed, locale), "success");
    setRemoving((current) => forget(current, member.id));
    if (done === false) notify(say(common.failed, locale), "error");
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      wide
      title={words.title[locale](calendarName)}
      closeLabel={say(common.close, locale)}
    >
      <div className={styles.body}>
        {canShare && (
          <Section level={3} title={say(words.find, locale)} description={say(words.findDescription, locale)}>
            <form className={styles.find} onSubmit={(event) => void find(event)} noValidate>
              <TextField
                label={say(words.identifier, locale)}
                value={identifier}
                autoComplete="off"
                error={notFound ? say(words.notFound, locale) : null}
                onChange={(input) => {
                  setIdentifier(input.target.value);
                  setNotFound(false);
                }}
              />
              <ButtonGroup>
                <Button
                  look="secondary"
                  type="submit"
                  icon="search"
                  pending={pending === "find"}
                  pendingLabel={say(words.finding, locale)}
                >
                  {say(words.findButton, locale)}
                </Button>
              </ButtonGroup>
            </form>
            {found && (
              <section aria-labelledby={foundId} className={styles.found}>
                <Card title={foundName} description={null}>
                  <div className={styles.account}>
                    <span id={foundId} className={styles.identifier}>
                      {foundName}
                    </span>
                    <FingerprintText
                      locale={locale}
                      label={say(words.fingerprint, locale)}
                      fingerprint={found.fingerprint}
                    />
                    <p className={styles.sentence}>{say(words.fingerprintDescription, locale)}</p>
                    <PermissionBoxes
                      locale={locale}
                      permissions={permissions}
                      onChange={setPermissions}
                      label={words.permissionsOf[locale](foundName)}
                    />
                    <p className={styles.warning}>
                      <Icon name="warning" />
                      <span>{say(words.warning, locale)}</span>
                    </p>
                    <ButtonGroup className={styles.buttons}>
                      <Button
                        look="primary"
                        icon="users"
                        pending={pending === "share"}
                        onClick={() => void shareWith(found)}
                      >
                        {say(words.shareButton, locale)}
                      </Button>
                    </ButtonGroup>
                  </div>
                </Card>
              </section>
            )}
          </Section>
        )}
        <Section level={3} title={say(words.members, locale)} description={say(words.membersDescription, locale)}>
          <ul className={styles.members}>
            {members
              .filter((member) => !removing[member.id])
              .map((member) => {
                const who = member.name ?? member.identifier;
                const editable = canShare && !member.owner && !member.you;
                return (
                  <li key={member.id} aria-label={who} className={styles.member}>
                    <Card title={who} description={null}>
                      <div className={styles.account}>
                        {member.name && <span className={styles.identifier}>{member.identifier}</span>}
                        {(member.owner || member.you || member.pending) && (
                          <div className={styles.states}>
                            {member.owner && <StatusBadge tone="accent">{say(words.owner, locale)}</StatusBadge>}
                            {member.you && <StatusBadge>{say(words.you, locale)}</StatusBadge>}
                            {member.pending && <StatusBadge tone="warning">{say(words.pending, locale)}</StatusBadge>}
                          </div>
                        )}
                        <FingerprintText
                          locale={locale}
                          label={say(words.fingerprint, locale)}
                          fingerprint={member.fingerprint}
                        />
                        {editable && (
                          <PermissionBoxes
                            locale={locale}
                            permissions={permissionsOf(member)}
                            onChange={(next) => void setMember(member, next)}
                            label={words.permissionsOf[locale](who)}
                          />
                        )}
                        {editable &&
                          (asking === member.id ? (
                            <div className={styles.ask}>
                              <p className={styles.warning}>
                                <Icon name="warning" />
                                <span>{say(words.removeWarning, locale)}</span>
                              </p>
                              <ButtonGroup wrap className={styles.buttons}>
                                <Button look="secondary" onClick={() => setAsking(null)}>
                                  {say(common.cancel, locale)}
                                </Button>
                                <Button look="danger" icon="trash" onClick={() => void removeMember(member)}>
                                  {words.removeTitle[locale](who)}
                                </Button>
                              </ButtonGroup>
                            </div>
                          ) : (
                            <ButtonGroup className={styles.buttons}>
                              <Button look="plain" icon="trash" onClick={() => setAsking(member.id)}>
                                {say(common.remove, locale)}
                              </Button>
                            </ButtonGroup>
                          ))}
                      </div>
                    </Card>
                  </li>
                );
              })}
          </ul>
        </Section>
      </div>
    </Dialog>
  );
}
