import { auditMigration } from "@sharadox/database-web-library/audit-migration";
import { createTypeTable } from "@sharadox/database-web-library/type-table-create";
import { createTypeCheck } from "@sharadox/database-web-library/type-check-create";
import { typeCountMigration } from "@sharadox/database-web-library/type-count-migration";
import { checkIdentifier } from "@sharadox/database-web-library/identifier";
import type { Migration } from "@sharadox/database-web-library/migration/type";
import type { EventMigrationOptions } from "@sharadox/calendar-web-library/event-migration/type";

/**
 * The table that records which event migrations a schema has applied, in that schema.
 *
 * @example
 * await migrate(database, createEventMigrations({ schema: "calendar" }), { table: EVENT_MIGRATION_TABLE });
 */
export const EVENT_MIGRATION_TABLE = "event_migration";

/**
 * Every table the event migrations make (besides the migration records), for backups and checks.
 *
 * @example
 * EVENT_TABLES.includes("event_reminder"); // true
 */
export const EVENT_TABLES = [
  "event_time",
  "event_all_day",
  "event_recurrence",
  "event_recurrence_end",
  "event_recurrence_exclusion",
  "event_reminder",
  "event_reminder_sent",
  "event_reminder_delivery",
  "event_reminder_contact",
  "event_reminder_application",
  "event_reminder_device",
  "event_reminder_default_contact",
  "event_reminder_default_application",
  "event_reminder_default_device",
  "event_reminder_delivery_contact",
  "event_reminder_delivery_application",
  "event_reminder_delivery_device",
  "device_subscription",
] as const;

/** The furthest a reminder may be from its event, in seconds: a year of 366 days. */
const REMINDER_MAXIMUM = 366 * 86_400;
const ID = "id uuid primary key default uuidv7() check (uuid_extract_version(id) = 7)";
const ITEM = "item_id uuid not null references item (id) on delete cascade";

function eventMigration(schema: string, actorTable: string): string {
  return `
      ${auditMigration({ schema, actorTable })}

      -- When an event happens, readable (Not Encrypted) so reminders can be sent: instants (an all-day event's dates
      -- at midnight UTC) and the IANA zone its wall time repeats in.
      create table event_time (
        ${ID},
        ${ITEM} unique,
        starts_at timestamptz not null,
        ends_at timestamptz not null,
        time_zone text not null check (char_length(time_zone) between 1 and 64),
        constraint event_time_order check (ends_at >= starts_at)
      );
      create index event_time_starts_at on event_time (starts_at);
      select audit_columns('event_time');

      -- An all-day event (presence).
      ${createTypeTable("event_all_day", "item")}

      -- Its RFC 5545 rule (without RRULE:), and when its last occurrence ends (absent: it repeats forever).
      create table event_recurrence (
        ${ID},
        ${ITEM} unique,
        rule text not null check (char_length(rule) between 1 and 1000)
      );
      select audit_columns('event_recurrence');
      create table event_recurrence_end (${ID}, ${ITEM} unique, ends_at timestamptz not null);
      select audit_columns('event_recurrence_end');

      -- The starts of occurrences left out (EXDATE).
      create table event_recurrence_exclusion (
        ${ID},
        ${ITEM},
        excluded_at timestamptz not null,
        constraint event_recurrence_exclusion_key unique (item_id, excluded_at)
      );
      select audit_columns('event_recurrence_exclusion');

      -- Reminders, seconds before each occurrence's start, and which occurrence each was sent for.
      create table event_reminder (
        ${ID},
        ${ITEM},
        offset_seconds integer not null check (offset_seconds between -${REMINDER_MAXIMUM} and ${REMINDER_MAXIMUM}),
        constraint event_reminder_key unique (item_id, offset_seconds)
      );
      select audit_columns('event_reminder');
      create table event_reminder_sent (
        ${ID},
        event_reminder_id uuid not null references event_reminder (id) on delete cascade,
        occurrence_starts_at timestamptz not null,
        constraint event_reminder_sent_key unique (event_reminder_id, occurrence_starts_at)
      );
      select audit_columns('event_reminder_sent');
`;
}

function reminderDeliveryMigration(accountTable: string): string {
  return `
      -- Which members already got a reminder for one occurrence, so a retry after a failure part way through the
      -- members sends only to those still waiting.
      create table event_reminder_delivery (
        ${ID},
        event_reminder_id uuid not null references event_reminder (id) on delete cascade,
        occurrence_starts_at timestamptz not null,
        account_id uuid not null references ${accountTable} (id) on delete cascade,
        constraint event_reminder_delivery_key unique (event_reminder_id, occurrence_starts_at, account_id)
      );
      create index event_reminder_delivery_account on event_reminder_delivery (account_id);
      select audit_columns('event_reminder_delivery');
`;
}

/** A field ciphertext of field-encryption-web-library (`fe1.<key>.<nonce>.<sealed>`), at most 8 KiB. */
const ciphertext = (column: string) => `${column} text not null check (char_length(${column}) between 1 and 8192)`;

function reminderChannelMigration(schema: string, accountTable: string): string {
  const channels = (thing: string) => ["contact", "application", "device"].map((channel) => `${thing}_${channel}`);
  return `
      ${typeCountMigration(schema)}

      -- How a reminder reaches each member, by their own choice (presence per reminder and member): Contact
      -- Communication (email to their Contacts), Application Communication (the account system's Communications, in
      -- the bell), Device Notification (Web Push). A member without rows for a reminder gets their default.
      ${channels("event_reminder")
        .map(
          (table) => `
      create table ${table} (
        ${ID},
        event_reminder_id uuid not null references event_reminder (id) on delete cascade,
        account_id uuid not null references ${accountTable} (id) on delete cascade,
        constraint ${table}_key unique (event_reminder_id, account_id)
      );
      create index ${table}_account on ${table} (account_id);
      select audit_columns('${table}');`,
        )
        .join("")}

      -- An account's default channels, for every reminder it chose nothing for (presence; none at all: Contact
      -- Communication only).
      ${channels("event_reminder_default")
        .map((table) => createTypeTable(table, accountTable, { column: "account_id" }))
        .join("")}

      -- Which channel each delivery was for, so a retry never repeats one: the deliveries made before the channels
      -- were emails, the contact channel.
      ${channels("event_reminder_delivery")
        .map((table) => createTypeTable(table, "event_reminder_delivery"))
        .join("")}
      insert into event_reminder_delivery_contact (event_reminder_delivery_id) select id from event_reminder_delivery;
      ${createTypeCheck("event_reminder_delivery", channels("event_reminder_delivery"), "at-least-one", { name: "event_reminder_delivery_channel" })}

      -- A device's Web Push subscription, one per device (its endpoint), for Device Notifications: the endpoint, its
      -- keys and the device's label Encrypted on Our Servers (field-encryption-web-library), the endpoint kept unique
      -- by its blind index.
      create table device_subscription (
        ${ID},
        account_id uuid not null references ${accountTable} (id) on delete cascade,
        ${ciphertext("endpoint_ciphertext")},
        endpoint_index text not null unique check (char_length(endpoint_index) = 43),
        ${ciphertext("p256dh_ciphertext")},
        ${ciphertext("auth_ciphertext")},
        ${ciphertext("label_ciphertext")}
      );
      create index device_subscription_account on device_subscription (account_id);
      select audit_columns('device_subscription');
`;
}

/**
 * calendar-web-library's migrations, forward only, for `migrate` (or `migrateEvent`, which runs them in the right
 * schema): the events' readable tables in `schema`, beside encrypted-folder-web-library's tables (run its migrations
 * first: these reference its `item`), each row going with its item, the audit columns referencing `actorTable`
 * (`account.application_account`), the reminders' deliveries, default channels and devices referencing `accountTable` (`account.account`), with the actor setting `<schema>.actor` as the folder library sets it. The same
 * options must be given every time, or the migrations read as changed.
 *
 * @example
 * await migrate(database, createEventMigrations({ schema: "calendar" }), { table: EVENT_MIGRATION_TABLE });
 */
export function createEventMigrations({
  schema,
  actorTable = "account.application_account",
  accountTable = "account.account",
}: EventMigrationOptions): Migration[] {
  checkIdentifier(schema, "schema");
  checkIdentifier(actorTable, "table", { qualified: true });
  checkIdentifier(accountTable, "table", { qualified: true });
  return [
    { name: "0001-event", sql: eventMigration(schema, actorTable) },
    { name: "0002-event-reminder-delivery", sql: reminderDeliveryMigration(accountTable) },
    { name: "0003-event-reminder-channel", sql: reminderChannelMigration(schema, accountTable) },
  ];
}
