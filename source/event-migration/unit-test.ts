import { expect, test } from "vitest";
import {
  createEventMigrations,
  EVENT_MIGRATION_TABLE,
  EVENT_TABLES,
} from "@sharadox/calendar-web-library/event-migration";

test("makes the migrations of the events' tables, beside the folders' item table", () => {
  const [migration, delivery, channel, ...rest] = createEventMigrations({ schema: "calendar" });
  expect(rest).toEqual([]);
  expect(channel!.name).toBe("0003-event-reminder-channel");
  expect(channel!.sql).not.toContain("insert into event_reminder_contact");
  expect(channel!.sql).toContain("constraint event_reminder_contact_key unique (event_reminder_id, account_id)");
  expect(channel!.sql).toContain(
    "insert into event_reminder_delivery_contact (event_reminder_delivery_id) select id from event_reminder_delivery;",
  );
  expect(channel!.sql).toContain("endpoint_index text not null unique");
  expect(createEventMigrations({ schema: "calendar", accountTable: "people.person" })[2]!.sql).toContain(
    "account_id uuid not null unique references people.person (id) on delete cascade",
  );
  expect(delivery!.name).toBe("0002-event-reminder-delivery");
  expect(delivery!.sql).toContain("create table event_reminder_delivery (");
  expect(delivery!.sql).toContain("account_id uuid not null references account.account (id) on delete cascade");
  expect(delivery!.sql).toContain("references event_reminder (id) on delete cascade");
  expect(createEventMigrations({ schema: "calendar", accountTable: "people.person" })[1]!.sql).toContain(
    "references people.person (id) on delete cascade",
  );
  expect(migration!.name).toBe("0001-event");
  for (const table of EVENT_TABLES)
    expect(`${migration!.sql}${delivery!.sql}${channel!.sql}`).toContain(`create table ${table} (`);
  expect(migration!.sql).toContain("references account.application_account (id)");
  expect(migration!.sql).toContain("references item (id) on delete cascade");
  expect(EVENT_MIGRATION_TABLE).toBe("event_migration");
  expect(createEventMigrations({ schema: "calendar", actorTable: "people.actor" })[0]!.sql).toContain(
    "references people.actor (id)",
  );
});

test("refuses a schema or an actor table that isn't a plain name", () => {
  expect(() => createEventMigrations({ schema: "calendar; drop" })).toThrow();
  expect(() => createEventMigrations({ schema: "calendar", actorTable: "x y" })).toThrow();
  expect(() => createEventMigrations({ schema: "calendar", accountTable: "x y" })).toThrow();
});
