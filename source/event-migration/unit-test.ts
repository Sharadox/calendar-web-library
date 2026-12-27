import { expect, test } from "vitest";
import {
  createEventMigrations,
  EVENT_MIGRATION_TABLE,
  EVENT_TABLES,
} from "@sharadox/calendar-web-library/event-migration";

test("makes one migration of the events' tables, beside the folders' item table", () => {
  const [migration, ...rest] = createEventMigrations({ schema: "calendar" });
  expect(rest).toEqual([]);
  expect(migration!.name).toBe("0001-event");
  for (const table of EVENT_TABLES) expect(migration!.sql).toContain(`create table ${table} (`);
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
});
