import { calendarMetadataSchema } from "@sharadox/calendar-web-library/calendar-metadata";
import { eventContentSchema } from "@sharadox/calendar-web-library/event-content";
import { checkEventSchedule, isEventSchedule } from "@sharadox/calendar-web-library/event-schedule-check";
import { expandRecurrence } from "@sharadox/calendar-web-library/recurrence-expand";
import { parseIcs } from "@sharadox/calendar-web-library/ics-parse";
import { formatIcs } from "@sharadox/calendar-web-library/ics-format";
import type { EventSchedule } from "@sharadox/calendar-web-library/event-schedule/type";
import type {
  Calendar,
  CalendarClient,
  CalendarClientOptions,
  CalendarEventItem,
} from "@sharadox/calendar-web-library/calendar-client/type";
import { FolderApiError } from "@sharadox/end-to-end-encryption-web-library/folder-api-error";
import type { Item } from "@sharadox/end-to-end-encryption-web-library/folder-client/type";

const DAY = 86_400_000;

/**
 * An item as an event, or null when it isn't one (content of another shape, or no schedule). The schedule isn't
 * signed, so it is checked here like any data from the server.
 */
function eventOf(item: Item): CalendarEventItem | null {
  const content = eventContentSchema.safeParse(item.content);
  if (!content.success || !isEventSchedule(item.readable)) return null;
  return {
    id: item.id,
    folderId: item.folderId,
    content: content.data,
    schedule: checkEventSchedule(item.readable),
    deleted: item.deleted,
  };
}

/** Whether a schedule has an occurrence touching [from, to) (all-day events a day wider, for every zone). */
function touches(schedule: EventSchedule, from: string, to: string): boolean {
  const range = schedule.allDay
    ? {
        from: new Date(Date.parse(from) - DAY).toISOString().slice(0, 10),
        to: new Date(Date.parse(to) + DAY).toISOString().slice(0, 10),
      }
    : { from, to };
  return expandRecurrence(schedule, { ...range, limit: 1 }).length > 0;
}

/**
 * The calendar client, built on end-to-end-encryption-web-library's folder client, so a browser, Node, an agent or
 * later a phone app all use the same code: calendars are Folders (their metadata `{ name, color, description }`,
 * end-to-end encrypted); events are items whose content (`EventContent`) the folder client encrypts and whose
 * schedule (`EventSchedule`) goes beside it as `readable`, so the server can send reminders. Everything is checked
 * before it is sent. `eventList` reads each folder's items and keeps the events touching the range; `icsImport`
 * skips events whose UID is already in the folder; `icsExport` writes the folder's events (trash left out);
 * `calendarPersonalEnsure` gives the account's default calendar, made once however many tabs ask at the same time;
 * `calendarSharerRead` names who invited this account to a calendar, with the inviter's fingerprint.
 *
 * @example
 * const calendar = createCalendarClient({ folderClient, productId: "-//Example//Calendar//EN" });
 * const personal = await calendar.calendarPersonalEnsure({ metadata: { name: "Personal", color: "#3366ff", description: "" } });
 * const work = await calendar.calendarCreate({ name: "Work", color: "#3366ff", description: "" });
 * await calendar.eventCreate(work, content, schedule);
 * const [pending] = (await calendar.calendarList()).filter(({ invitation }) => invitation);
 * const sharer = await calendar.calendarSharerRead(pending); // { identifier, fingerprint }: the inviter's
 */
export function createCalendarClient({
  folderClient,
  productId,
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
  pageSize = 100,
}: CalendarClientOptions): CalendarClient {
  const calendarList = async (): Promise<Calendar[]> =>
    (await folderClient.folderList()).flatMap((folder) => {
      const metadata = calendarMetadataSchema.safeParse(folder.metadata);
      return metadata.success ? [{ ...folder, metadata: metadata.data }] : [];
    });

  const calendarCreate: CalendarClient["calendarCreate"] = async (metadata, options = {}) =>
    folderClient.folderCreate({
      metadata: calendarMetadataSchema.parse(metadata),
      ...(options.default ? { default: true } : {}),
    });

  /** The calendar with this id among `calendars`; a folder that isn't one of this account's calendars is refused. */
  const calendarFind = (calendars: Calendar[], folderId: string): Calendar => {
    const calendar = calendars.find(({ id }) => id === folderId);
    if (!calendar) throw new TypeError(`folder ${folderId} isn't a calendar`);
    return calendar;
  };

  const defaultRead = async (): Promise<Calendar | undefined> =>
    (await calendarList()).find((calendar) => calendar.default);

  const folderEvents = async (folderId: string): Promise<CalendarEventItem[]> => {
    const events: CalendarEventItem[] = [];
    let cursor: string | undefined;
    do {
      const page = await folderClient.itemList({ folderId, cursor, limit: pageSize });
      for (const item of page.items) {
        const event = eventOf(item);
        if (event && !event.deleted) events.push(event);
      }
      cursor = page.nextCursor ?? undefined;
    } while (cursor !== undefined);
    return events;
  };

  /**
   * Sends a write the folder server refuses during a rotation (item-create, item-write, item-move: deleting,
   * restoring, renaming and sharing go on); refused with a 409 conflict while one of its calendars (`placed`) waits for a new key, the refusal
   * is marked `rotation` (`renew` when this account may share it, else `wait`). Any other refusal, or one whose
   * calendars can't be read, is thrown as it came.
   */
  const written = async <T>(send: () => Promise<T>, placed: () => Promise<string[]>): Promise<T> => {
    try {
      return await send();
    } catch (error) {
      if (error instanceof FolderApiError && error.status === 409 && error.reason === "conflict") {
        const [folderIds, calendars] = await Promise.all([placed(), calendarList()]).catch(
          (): [string[], Calendar[]] => [[], []],
        );
        const waiting = calendars.find(({ id, rotation }) => rotation && folderIds.includes(id));
        if (waiting) Object.assign(error, { rotation: waiting.permission.share ? "renew" : "wait" });
      }
      throw error;
    }
  };
  /** The calendar an event is in, for marking its refused write. */
  const eventFolder = async (eventId: string) => [(await folderClient.itemRead({ itemId: eventId })).folderId];

  const eventCreate: CalendarClient["eventCreate"] = (folderId, content, schedule) =>
    written(
      async () =>
        folderClient.itemCreate({
          folderId,
          content: eventContentSchema.parse(content),
          readable: checkEventSchedule(schedule),
        }),
      async () => [folderId],
    );

  return {
    calendarList,
    calendarCreate,
    calendarPersonalEnsure: async ({ metadata }) => {
      const checked = calendarMetadataSchema.parse(metadata);
      const found = await defaultRead();
      if (found) return found;
      try {
        await calendarCreate(checked, { default: true });
      } catch (error) {
        if (!(error instanceof FolderApiError) || error.reason !== "default-exists") throw error;
      }
      const ensured = await defaultRead();
      if (!ensured) throw new TypeError("the account's default folder isn't a calendar");
      return ensured;
    },
    calendarRename: async (folderId, metadata) =>
      folderClient.folderRename({ folderId, metadata: calendarMetadataSchema.parse(metadata) }),
    calendarDelete: (folderId) => folderClient.folderDelete({ folderId }),
    calendarRotate: (folderId) => folderClient.folderRotate({ folderId }),
    calendarSharerRead: async ({ id, inviter }) => {
      const members = await folderClient.memberList({ folderId: id });
      const member =
        members.find((entry) => entry.id === inviter.memberId) ??
        members.find((entry) => entry.signingPublicKey === inviter.signingPublicKey);
      if (!member) throw new TypeError(`no member of calendar ${id} holds its inviter's key`);
      return { identifier: member.identifier, fingerprint: inviter.fingerprint };
    },
    eventList: async ({ from, to, folderIds }) => {
      const folders = folderIds
        ? await calendarList().then((calendars) => folderIds.map((folderId) => calendarFind(calendars, folderId).id))
        : (await calendarList()).filter(({ invitation }) => !invitation).map(({ id }) => id);
      const events = (await Promise.all(folders.map(folderEvents))).flat();
      return events.filter(({ schedule }) => touches(schedule, from, to));
    },
    eventRead: async (eventId) => {
      const event = eventOf(await folderClient.itemRead({ itemId: eventId }));
      if (!event) throw new TypeError(`item ${eventId} isn't an event`);
      return event;
    },
    eventCreate,
    eventWrite: (eventId, content, schedule) =>
      written(
        async () =>
          folderClient.itemWrite({
            itemId: eventId,
            content: eventContentSchema.parse(content),
            readable: checkEventSchedule(schedule),
          }),
        () => eventFolder(eventId),
      ),
    eventMove: (eventId, folderId) =>
      written(
        () => folderClient.itemMove({ itemId: eventId, folderId }),
        // Only the target's rotation refuses a move.
        async () => [folderId],
      ),
    eventDelete: (eventId) => folderClient.itemDelete({ itemId: eventId }),
    eventRestore: (eventId) => folderClient.itemRestore({ itemId: eventId }),
    icsImport: async (folderId, text) => {
      const { events, skipped } = parseIcs(text, { timeZone });
      const known = new Set((await folderEvents(folderId)).map(({ content }) => content.uid).filter(Boolean));
      const created: string[] = [];
      let duplicates = 0;
      for (const { content, schedule } of events) {
        if (content.uid !== "" && known.has(content.uid)) {
          duplicates += 1;
          continue;
        }
        created.push(await eventCreate(folderId, content, schedule));
        if (content.uid !== "") known.add(content.uid);
      }
      return { created, duplicates, skipped };
    },
    icsExport: async (folderId) => {
      const calendar = calendarFind(await calendarList(), folderId);
      const events = await folderEvents(folderId);
      return formatIcs(
        events.map(({ id, content, schedule }) => ({ id, content, schedule })),
        { productId, name: calendar.metadata.name },
      );
    },
  };
}
