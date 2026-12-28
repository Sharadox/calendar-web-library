import { sql, type Kysely } from "kysely";
import { findRecurrenceEnd } from "@sharadox/calendar-web-library/recurrence-end";
import type { EventSchedule } from "@sharadox/calendar-web-library/event-schedule/type";
import type { EventDatabase } from "@sharadox/calendar-web-library/event-database/type";
import { readReminderDefault } from "@sharadox/calendar-web-library/reminder-default";
import type { EventRangeOptions, StoredEventSchedule } from "@sharadox/calendar-web-library/event-schedule-store/type";

/** How far an all-day event's day may be from its UTC date anywhere on Earth: 14 hours, rounded up to a day. */
const DAY = 86_400_000;

/** An all-day date as stored (midnight UTC), or an instant as it is. */
const storedTime = (text: string, allDay: boolean) => new Date(allDay ? `${text}T00:00:00Z` : text);
/** A stored time back in the schedule's form. */
const scheduleTime = (time: Date, allDay: boolean) =>
  allDay ? time.toISOString().slice(0, 10) : time.toISOString().replace(".000Z", "Z");

/**
 * Replaces an item's schedule rows with `schedule` (already checked): its time, all-day presence, rule, recurrence
 * end and exclusions; its reminders are matched (offsets gone are deleted with their sent records and channels, new
 * ones added with the default channels of the calendar's owner, `readReminderDefault`, the rest kept with their
 * channels so a reminder already sent isn't sent again). Run it inside the item's own transaction.
 *
 * @example
 * await writeEventSchedule(transaction, itemId, schedule);
 */
export async function writeEventSchedule(
  database: Kysely<EventDatabase>,
  itemId: string,
  schedule: EventSchedule,
): Promise<void> {
  const { allDay } = schedule;
  for (const table of [
    "event_time",
    "event_all_day",
    "event_recurrence",
    "event_recurrence_end",
    "event_recurrence_exclusion",
  ] as const)
    await database.deleteFrom(table).where("item_id", "=", itemId).execute();
  await database
    .insertInto("event_time")
    .values({
      item_id: itemId,
      starts_at: storedTime(schedule.start, allDay),
      ends_at: storedTime(schedule.end, allDay),
      time_zone: schedule.timeZone,
    })
    .execute();
  if (allDay) await database.insertInto("event_all_day").values({ item_id: itemId }).execute();
  if (schedule.rule !== null) {
    await database.insertInto("event_recurrence").values({ item_id: itemId, rule: schedule.rule }).execute();
    const end = findRecurrenceEnd(schedule);
    if (end !== null)
      await database
        .insertInto("event_recurrence_end")
        .values({ item_id: itemId, ends_at: storedTime(end, allDay) })
        .execute();
  }
  if (schedule.exclusions.length > 0)
    await database
      .insertInto("event_recurrence_exclusion")
      .values(schedule.exclusions.map((exclusion) => ({ item_id: itemId, excluded_at: storedTime(exclusion, allDay) })))
      .onConflict((conflict) => conflict.doNothing())
      .execute();
  let removed = database.deleteFrom("event_reminder").where("item_id", "=", itemId);
  if (schedule.reminders.length > 0) removed = removed.where("offset_seconds", "not in", schedule.reminders);
  await removed.execute();
  if (schedule.reminders.length > 0) {
    // A new reminder starts from the default channels of its calendar's owner (every folder has exactly one), and
    // gets them in the same statement: the commit refuses a reminder without a channel.
    const { account_id } = await database
      .selectFrom("item")
      .innerJoin("folder_owner", "folder_owner.folder_id", "item.folder_id")
      .select("folder_owner.account_id")
      .where("item.id", "=", itemId)
      .executeTakeFirstOrThrow();
    const channels = await readReminderDefault(database, account_id);
    const offsets = schedule.reminders.map((offset) => sql`(${itemId}, ${offset})`);
    const channelRows = channels.map(
      (channel) =>
        sql`, ${sql.id(`added_${channel}`)} as (insert into ${sql.table(`event_reminder_${channel}`)} (event_reminder_id)
          select id from added)`,
    );
    await sql`with added as (
        insert into event_reminder (item_id, offset_seconds) values ${sql.join(offsets)}
        on conflict (item_id, offset_seconds) do nothing returning id
      )${sql.join(channelRows, sql``)}
      select count(*) from added`.execute(database);
  }
}

/** The full schedules of the given items, as stored (items without a schedule left out). */
async function readSchedules(
  database: Kysely<EventDatabase>,
  itemIds: string[],
): Promise<Map<string, StoredEventSchedule>> {
  const found = new Map<string, StoredEventSchedule>();
  if (itemIds.length === 0) return found;
  const rows = await database
    .selectFrom("event_time")
    .innerJoin("item", "item.id", "event_time.item_id")
    .leftJoin("event_all_day", "event_all_day.item_id", "event_time.item_id")
    .leftJoin("event_recurrence", "event_recurrence.item_id", "event_time.item_id")
    .select([
      "event_time.item_id as itemId",
      "item.folder_id as folderId",
      "event_time.starts_at as startsAt",
      "event_time.ends_at as endsAt",
      "event_time.time_zone as timeZone",
      "event_all_day.id as allDayId",
      "event_recurrence.rule as rule",
    ])
    .where("event_time.item_id", "in", itemIds)
    .orderBy("event_time.starts_at")
    .orderBy("event_time.item_id")
    .execute();
  for (const row of rows) {
    const allDay = row.allDayId !== null;
    found.set(row.itemId, {
      itemId: row.itemId,
      folderId: row.folderId,
      schedule: {
        start: scheduleTime(row.startsAt, allDay),
        end: scheduleTime(row.endsAt, allDay),
        timeZone: row.timeZone,
        allDay,
        rule: row.rule,
        exclusions: [],
        reminders: [],
      },
    });
  }
  const exclusions = await database
    .selectFrom("event_recurrence_exclusion")
    .select(["item_id", "excluded_at"])
    .where("item_id", "in", itemIds)
    .orderBy("excluded_at")
    .execute();
  for (const { item_id, excluded_at } of exclusions) {
    const stored = found.get(item_id)!.schedule;
    stored.exclusions.push(scheduleTime(excluded_at, stored.allDay));
  }
  const reminders = await database
    .selectFrom("event_reminder")
    .select(["item_id", "offset_seconds"])
    .where("item_id", "in", itemIds)
    .orderBy("offset_seconds")
    .execute();
  for (const { item_id, offset_seconds } of reminders) found.get(item_id)!.schedule.reminders.push(offset_seconds);
  return found;
}

/**
 * The schedules of the given items, by item id (items without one left out): what the folder API hands back beside
 * each item's ciphertext, as `readable`. Exclusions are in time order, reminders smallest first.
 *
 * @example
 * const schedules = await readEventSchedules(database, [itemId]);
 * schedules.get(itemId)?.start; // "2027-01-04T10:00:00Z"
 */
export async function readEventSchedules(
  database: Kysely<EventDatabase>,
  itemIds: string[],
): Promise<Map<string, EventSchedule>> {
  const stored = await readSchedules(database, itemIds);
  return new Map([...stored].map(([itemId, { schedule }]) => [itemId, schedule]));
}

/**
 * The events of `folderIds` that may have an occurrence touching [`from`, `to`), not in the trash, with their
 * schedules, sorted by first start: a superset (all-day events are taken a day wider; a repeating one whenever its
 * recurrence spans the range), to expand exactly with `listOccurrences`. The site checks the caller's membership of
 * the folders first.
 *
 * @example
 * const events = await readEventRange(database, { folderIds, from: "2027-01-01T00:00:00Z", to: "2027-02-01T00:00:00Z" });
 */
export async function readEventRange(
  database: Kysely<EventDatabase>,
  { folderIds, from, to }: EventRangeOptions,
): Promise<StoredEventSchedule[]> {
  if (folderIds.length === 0) return [];
  const earliest = new Date(Date.parse(from) - DAY);
  const latest = new Date(Date.parse(to) + DAY);
  const rows = await database
    .selectFrom("event_time")
    .innerJoin("item", "item.id", "event_time.item_id")
    .leftJoin("event_recurrence", "event_recurrence.item_id", "event_time.item_id")
    .leftJoin("event_recurrence_end", "event_recurrence_end.item_id", "event_time.item_id")
    .select("event_time.item_id as itemId")
    .where("item.folder_id", "in", folderIds)
    .where((where) =>
      where.not(
        where.exists(where.selectFrom("item_deleted").select("id").whereRef("item_deleted.item_id", "=", "item.id")),
      ),
    )
    .where("event_time.starts_at", "<", latest)
    .where(
      sql<boolean>`case
        when ${sql.ref("event_recurrence.id")} is null then ${sql.ref("event_time.ends_at")} >= ${earliest}
        when ${sql.ref("event_recurrence_end.id")} is null then true
        else ${sql.ref("event_recurrence_end.ends_at")} >= ${earliest} end`,
    )
    .execute();
  return [
    ...(
      await readSchedules(
        database,
        rows.map(({ itemId }) => itemId),
      )
    ).values(),
  ];
}
