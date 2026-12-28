import { afterAll, beforeAll, expect, test } from "vitest";
import { sql } from "kysely";
import { createTestFieldKeyring } from "@sharadox/field-encryption-web-library/test-keyring";
import { decryptField } from "@sharadox/field-encryption-web-library/field-decrypt";
import {
  addDeviceSubscription,
  deleteDeviceSubscription,
  deleteDeviceSubscriptionByEndpoint,
  deviceSubscriptionColumns,
  listDeviceSubscriptions,
  readDevicePushSubscriptions,
} from "@sharadox/calendar-web-library/device-subscription";
import { createTestEventDatabase } from "@sharadox/calendar-web-library/test-event-database";
import type { TestEventDatabase } from "@sharadox/calendar-web-library/test-event-database/type";

let memory: TestEventDatabase;
beforeAll(async () => {
  memory = await createTestEventDatabase();
}, 120_000);
afterAll(() => memory.close());

const keyring = createTestFieldKeyring();
const context = { keyring };
const P256DH = `B${"A".repeat(86)}`;
const AUTH = "a".repeat(22);
const device = (name: string, label = "Firefox on Linux") => ({
  endpoint: `https://push.example.com/send/${name}`,
  p256dh: P256DH,
  auth: AUTH,
  label,
});

test("adds a device, lists it with its label and id only, and stores everything personal encrypted", async () => {
  const { accountId } = await memory.createFolder();
  const id = await addDeviceSubscription(memory.database, context, { accountId, ...device("first") });
  const listed = await listDeviceSubscriptions(memory.database, context, accountId);
  expect(listed).toEqual([{ id, label: "Firefox on Linux", createdAt: expect.any(String) }]);
  expect(Object.keys(listed[0]!).sort()).toEqual(["createdAt", "id", "label"]);
  const { rows } = await sql<Record<string, string>>`select * from device_subscription where id = ${id}`.execute(
    memory.database,
  );
  const stored = JSON.stringify(rows[0]);
  for (const value of ["push.example.com", P256DH, AUTH, "Firefox"]) expect(stored).not.toContain(value);
  expect(
    await decryptField(keyring, {
      column: deviceSubscriptionColumns("calendar").label,
      ciphertext: rows[0]!.label_ciphertext!,
    }),
  ).toBe("Firefox on Linux");
  expect(await readDevicePushSubscriptions(memory.database, context, accountId)).toEqual([
    { id, endpoint: device("first").endpoint, p256dh: P256DH, auth: AUTH },
  ]);
});

test("one row per device: the same endpoint again updates it, even from another account", async () => {
  const { accountId } = await memory.createFolder();
  const other = (await memory.createFolder()).accountId;
  const id = await addDeviceSubscription(memory.database, context, { accountId, ...device("same") });
  expect(
    await addDeviceSubscription(memory.database, context, { accountId, ...device("same", "Firefox on Arch Linux") }),
  ).toBe(id);
  expect((await listDeviceSubscriptions(memory.database, context, accountId)).map(({ label }) => label)).toEqual([
    "Firefox on Arch Linux",
  ]);
  expect(await addDeviceSubscription(memory.database, context, { accountId: other, ...device("same") })).toBe(id);
  expect(await listDeviceSubscriptions(memory.database, context, accountId)).toEqual([]);
  expect((await listDeviceSubscriptions(memory.database, context, other)).map(({ id }) => id)).toEqual([id]);
});

test("lists an account's devices oldest first, in any schema", async () => {
  const { accountId } = await memory.createFolder();
  const first = await addDeviceSubscription(
    memory.database,
    { keyring, schema: "calendar" },
    {
      accountId,
      ...device("phone", "Safari on iPhone"),
    },
  );
  const second = await addDeviceSubscription(memory.database, context, { accountId, ...device("laptop") });
  expect((await listDeviceSubscriptions(memory.database, context, accountId)).map(({ id }) => id)).toEqual([
    first,
    second,
  ]);
  expect(await listDeviceSubscriptions(memory.database, context, (await memory.createFolder()).accountId)).toEqual([]);
  expect(await readDevicePushSubscriptions(memory.database, context, accountId)).toHaveLength(2);
});

test("deletes a device by id, only its own account's", async () => {
  const { accountId } = await memory.createFolder();
  const other = (await memory.createFolder()).accountId;
  const id = await addDeviceSubscription(memory.database, context, { accountId, ...device("delete") });
  expect(await deleteDeviceSubscription(memory.database, { accountId: other, id })).toBe(false);
  expect(await deleteDeviceSubscription(memory.database, { accountId, id })).toBe(true);
  expect(await deleteDeviceSubscription(memory.database, { accountId, id })).toBe(false);
  expect(await listDeviceSubscriptions(memory.database, context, accountId)).toEqual([]);
});

test("deletes a device by its endpoint, when its push service answers that it's gone (404 or 410)", async () => {
  const { accountId } = await memory.createFolder();
  await addDeviceSubscription(memory.database, context, { accountId, ...device("gone") });
  expect(await deleteDeviceSubscriptionByEndpoint(memory.database, context, device("gone").endpoint)).toBe(true);
  expect(await deleteDeviceSubscriptionByEndpoint(memory.database, context, device("gone").endpoint)).toBe(false);
  expect(await listDeviceSubscriptions(memory.database, context, accountId)).toEqual([]);
});

test("refuses what isn't a Web Push subscription, without saying the values", async () => {
  const { accountId } = await memory.createFolder();
  const refused = [
    { endpoint: "http://push.example.com/send/plain" },
    { endpoint: "not an address" },
    { endpoint: `https://push.example.com/${"x".repeat(2048)}` },
    { p256dh: "short" },
    { p256dh: `A${"A".repeat(86)}` },
    { auth: "!".repeat(22) },
    { label: "   " },
    { label: "x".repeat(101) },
  ];
  for (const change of refused)
    await expect(
      addDeviceSubscription(memory.database, context, { accountId, ...device("refused"), ...change }),
    ).rejects.toThrow(/device-subscription/);
  await expect(addDeviceSubscription(memory.database, context, { accountId, ...device("refused") })).resolves.toEqual(
    expect.any(String),
  );
  expect(() => deviceSubscriptionColumns("calendar; drop")).toThrow();
});

test("a device goes with its account", async () => {
  const { accountId } = await memory.createFolder();
  await addDeviceSubscription(memory.database, context, { accountId, ...device("account") });
  await sql`delete from account.account where id = ${accountId}`.execute(memory.database);
  expect(await listDeviceSubscriptions(memory.database, context, accountId)).toEqual([]);
});
