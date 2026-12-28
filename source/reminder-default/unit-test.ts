import { afterAll, beforeAll, expect, test } from "vitest";
import { readReminderDefault, setReminderDefault } from "@sharadox/calendar-web-library/reminder-default";
import { createTestEventDatabase } from "@sharadox/calendar-web-library/test-event-database";
import type { TestEventDatabase } from "@sharadox/calendar-web-library/test-event-database/type";

let memory: TestEventDatabase;
beforeAll(async () => {
  memory = await createTestEventDatabase();
}, 120_000);
afterAll(() => memory.close());

test("an account's default is Contact Communication only until it chooses, then exactly what it chose", async () => {
  const { accountId } = await memory.createFolder();
  expect(await readReminderDefault(memory.database, accountId)).toEqual(["contact"]);
  await setReminderDefault(memory.database, accountId, ["device", "application"]);
  expect(await readReminderDefault(memory.database, accountId)).toEqual(["application", "device"]);
  await memory.database
    .transaction()
    .execute((transaction) => setReminderDefault(transaction, accountId, ["application"]));
  expect(await readReminderDefault(memory.database, accountId)).toEqual(["application"]);
  await expect(setReminderDefault(memory.database, accountId, [])).rejects.toThrow(/at least one/);
  expect(await readReminderDefault(memory.database, accountId)).toEqual(["application"]);
  const { readDefaultsByAccount } = await import("@sharadox/calendar-web-library/reminder-channel");
  expect(await readDefaultsByAccount(memory.database, [])).toEqual(new Map());
});

test("deleting the account deletes its default", async () => {
  const { accountId } = await memory.createFolder();
  await setReminderDefault(memory.database, accountId, ["device"]);
  await memory.database
    .deleteFrom("account.account" as never)
    .where("id" as never, "=", accountId as never)
    .execute();
  expect(await readReminderDefault(memory.database, accountId)).toEqual(["contact"]);
});
