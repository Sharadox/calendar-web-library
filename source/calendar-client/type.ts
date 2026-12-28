import type { FolderClient, Folder } from "@sharadox/end-to-end-encryption-web-library/folder-client/type";
import type { CalendarMetadata } from "@sharadox/calendar-web-library/calendar-metadata/type";
import type { EventContent } from "@sharadox/calendar-web-library/event-content/type";
import type { EventSchedule } from "@sharadox/calendar-web-library/event-schedule/type";
import type { IcsSkip } from "@sharadox/calendar-web-library/ics-parse/type";
import type { CalendarSharer } from "@sharadox/calendar-web-library/calendar-invitation-dialog/type";

/**
 * What the calendar client needs of end-to-end-encryption-web-library's folder client: its folder and item actions,
 * with the `readable` pass-through (an item's schedule, sent in plain text on create and write, handed back on reads).
 */
export type CalendarFolderClient = Pick<
  FolderClient,
  | "folderList"
  | "folderCreate"
  | "folderRename"
  | "folderDelete"
  | "folderRotate"
  | "itemList"
  | "itemRead"
  | "itemCreate"
  | "itemWrite"
  | "itemMove"
  | "itemDelete"
  | "itemRestore"
  | "memberList"
>;

/**
 * What `createCalendarClient` takes: the folder client (a browser's, Node's, an agent's, later a phone's), the PRODID
 * its ICS exports carry, the zone for an import's floating times (the platform's unless told), and the page size
 * for reading items (100).
 */
export type CalendarClientOptions = {
  folderClient: CalendarFolderClient;
  productId: string;
  timeZone?: string;
  pageSize?: number;
};

/**
 * A calendar: a Folder whose metadata is a calendar's, with `default` (true only on the caller's own default
 * calendar) and its `inviter` (folder-client's `FolderInviter`
 * `{ signingPublicKey, fingerprint, memberId? }`: whoever signed this account's key to it, signature-checked).
 */
export type Calendar = Omit<Folder, "metadata"> & { metadata: CalendarMetadata };

/**
 * How a write refused during a key rotation is marked (`rotation` on the thrown `FolderApiError`): `renew` when this
 * account may share the calendar (it can give the key: `calendarRotate`), `wait` when it can't.
 */
export type CalendarRotationRefusal = "renew" | "wait";

/** What `calendarCreate` takes besides the metadata: whether the calendar is the account's default. */
export type CalendarCreateOptions = { default?: boolean };

/** An event: its item's id and folder, its decrypted content, its readable schedule, whether it is in the trash. */
export type CalendarEventItem = {
  id: string;
  folderId: string;
  content: EventContent;
  schedule: EventSchedule;
  deleted: boolean;
};

/**
 * What an ICS import did: the events it made, how many it found already in the calendar by UID, and what
 * `parseIcs` skipped, each with its `IcsSkipReason` identifier (`duplicate` for a UID repeated in the file).
 */
export type IcsImportResult = { created: string[]; duplicates: number; skipped: IcsSkip[] };

/**
 * The calendar client: calendars and events over the folder API, encrypted and checked inside. A write refused with
 * a 409 conflict while its calendar waits for a new key throws the `FolderApiError` marked with `rotation`
 * (`CalendarRotationRefusal`), which `failureWords` says plainly.
 */
export type CalendarClient = {
  calendarList: () => Promise<Calendar[]>;
  /**
   * Makes a calendar; with `default: true` it becomes the account's default (at most one: another is refused with a
   * `FolderApiError` of status 409 and reason `default-exists`).
   */
  calendarCreate: (metadata: CalendarMetadata, options?: CalendarCreateOptions) => Promise<string>;
  /**
   * The account's default calendar ("Personal"), made with `metadata` when it has none yet: once, even when several
   * tabs or devices ask at the same time (the one that loses the race reads the one there is). Throws any other
   * refusal, and a TypeError when the default folder isn't a calendar.
   */
  calendarPersonalEnsure: (input: { metadata: CalendarMetadata }) => Promise<Calendar>;
  calendarRename: (folderId: string, metadata: CalendarMetadata) => Promise<void>;
  calendarDelete: (folderId: string) => Promise<void>;
  /**
   * Gives a calendar whose `rotation` is pending (a member's account or Access was deleted) its new key, as a member
   * who may share (`permission.share`): writes work again for everyone. A 409 conflict when nothing is pending.
   */
  calendarRotate: (folderId: string) => Promise<void>;
  /**
   * Who shared a calendar with this account, for `CalendarInvitationDialog`: the member who invited it (by the
   * inviter's `memberId`, else by its signing key) with the inviter's own fingerprint, never the owner's. Throws a
   * TypeError when no member holds the inviter's key.
   */
  calendarSharerRead: (calendar: Pick<Calendar, "id" | "inviter">) => Promise<CalendarSharer>;
  eventList: (input: { from: string; to: string; folderIds?: string[] }) => Promise<CalendarEventItem[]>;
  /**
   * The events the last `eventList` found failing their check (signed by no member's key, or a ciphertext that
   * doesn't open), by id and calendar, never their content: show them as "Can't Be Verified". Deleted ones are left out.
   */
  eventUnverifiedRead: () => { id: string; folderId: string }[];
  eventRead: (eventId: string) => Promise<CalendarEventItem>;
  eventCreate: (folderId: string, content: EventContent, schedule: EventSchedule) => Promise<string>;
  eventWrite: (eventId: string, content: EventContent, schedule: EventSchedule) => Promise<void>;
  eventMove: (eventId: string, folderId: string) => Promise<void>;
  eventDelete: (eventId: string) => Promise<void>;
  eventRestore: (eventId: string) => Promise<void>;
  icsImport: (folderId: string, text: string) => Promise<IcsImportResult>;
  icsExport: (folderId: string) => Promise<string>;
};
