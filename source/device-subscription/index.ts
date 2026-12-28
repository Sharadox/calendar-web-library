import { z } from "zod";
import type { Kysely } from "kysely";
import { checkIdentifier } from "@sharadox/database-web-library/identifier";
import { blindIndex } from "@sharadox/field-encryption-web-library/blind-index";
import { decryptField } from "@sharadox/field-encryption-web-library/field-decrypt";
import { encryptField } from "@sharadox/field-encryption-web-library/field-encrypt";
import type { EventDatabase } from "@sharadox/calendar-web-library/event-database/type";
import type {
  DevicePushSubscription,
  DeviceSubscriptionColumns,
  DeviceSubscriptionContext,
  DeviceSubscriptionInput,
  DeviceSubscriptionSummary,
} from "@sharadox/calendar-web-library/device-subscription/type";

/** The longest endpoint taken: push services' addresses are far shorter. */
const ENDPOINT_MAXIMUM = 2048;

/**
 * A Web Push subscription as the browser gives it: an https endpoint, `p256dh` the device's P-256 public key (65
 * bytes, uncompressed: base64url starting with B) and `auth` its 16-byte secret, both base64url without padding, and
 * a label of 1 to 100 characters.
 */
const subscriptionSchema = z.object({
  accountId: z.string().min(1),
  endpoint: z
    .string()
    .max(ENDPOINT_MAXIMUM)
    .refine((endpoint) => URL.canParse(endpoint) && new URL(endpoint).protocol === "https:"),
  p256dh: z.string().regex(/^B[A-Za-z0-9_-]{86}$/),
  auth: z.string().regex(/^[A-Za-z0-9_-]{22}$/),
  label: z
    .string()
    .trim()
    .min(1)
    .refine((label) => [...label].length <= 100),
});

/**
 * Where each of a device's encrypted values is stored, `<schema>.device_subscription.<column>`: the column a
 * ciphertext opens in (field-encryption-web-library). Refuses a schema that isn't a plain name.
 *
 * @example
 * deviceSubscriptionColumns("calendar").label; // "calendar.device_subscription.label"
 */
export function deviceSubscriptionColumns(schema: string): DeviceSubscriptionColumns {
  checkIdentifier(schema, "schema");
  const column = (name: string) => `${schema}.device_subscription.${name}`;
  return { endpoint: column("endpoint"), p256dh: column("p256dh"), auth: column("auth"), label: column("label") };
}

/** The blind index an endpoint is kept unique and found by. */
const endpointIndex = ({ keyring, schema = "calendar" }: DeviceSubscriptionContext, endpoint: string) =>
  blindIndex(keyring, { column: deviceSubscriptionColumns(schema).endpoint, value: endpoint });

/**
 * Adds a device an account allowed to show its reminders (Device Notification): its Web Push subscription and label,
 * each Encrypted on Our Servers, the endpoint kept unique by its blind index. The same endpoint again (the browser
 * subscribed anew, or another account signed in on it) updates that device's row, which then reaches the account
 * that gave it last. Answers the device's id. Throws for a value that isn't a subscription; the message never holds
 * it.
 *
 * @example
 * const id = await addDeviceSubscription(database, { keyring }, { accountId, ...subscription.toJSON().keys, endpoint, label: "Firefox on Linux" });
 */
export async function addDeviceSubscription(
  database: Kysely<EventDatabase>,
  context: DeviceSubscriptionContext,
  subscription: DeviceSubscriptionInput,
): Promise<string> {
  const parsed = subscriptionSchema.safeParse(subscription);
  if (!parsed.success)
    throw new Error(
      `device-subscription: not a Web Push subscription (${parsed.error.issues.map(({ path }) => path.join(".")).join(", ")})`,
    );
  const { accountId, endpoint, p256dh, auth, label } = parsed.data;
  const { keyring, schema = "calendar" } = context;
  const columns = deviceSubscriptionColumns(schema);
  const values = {
    account_id: accountId,
    endpoint_ciphertext: await encryptField(keyring, { column: columns.endpoint, value: endpoint }),
    p256dh_ciphertext: await encryptField(keyring, { column: columns.p256dh, value: p256dh }),
    auth_ciphertext: await encryptField(keyring, { column: columns.auth, value: auth }),
    label_ciphertext: await encryptField(keyring, { column: columns.label, value: label }),
  };
  const { id } = await database
    .insertInto("device_subscription")
    .values({ ...values, endpoint_index: await endpointIndex(context, endpoint) })
    .onConflict((conflict) => conflict.column("endpoint_index").doUpdateSet(values))
    .returning("id")
    .executeTakeFirstOrThrow();
  return id;
}

/**
 * An account's devices, oldest first, as its person sees them: the id and the label (opened), never the endpoint or
 * the keys.
 *
 * @example
 * await listDeviceSubscriptions(database, { keyring }, accountId); // [{ id, label: "Firefox on Linux", createdAt }]
 */
export async function listDeviceSubscriptions(
  database: Kysely<EventDatabase>,
  { keyring, schema = "calendar" }: DeviceSubscriptionContext,
  accountId: string,
): Promise<DeviceSubscriptionSummary[]> {
  const rows = await database
    .selectFrom("device_subscription")
    .select(["id", "label_ciphertext", "created_at"])
    .where("account_id", "=", accountId)
    .orderBy("created_at")
    .orderBy("id")
    .execute();
  const column = deviceSubscriptionColumns(schema).label;
  return Promise.all(
    rows.map(async ({ id, label_ciphertext, created_at }) => ({
      id,
      label: await decryptField(keyring, { column, ciphertext: label_ciphertext }),
      createdAt: created_at.toISOString(),
    })),
  );
}

/**
 * An account's devices with what a Web Push sender needs (the endpoint and keys, opened), oldest first. Server only:
 * never hand it to a browser.
 *
 * @example
 * for (const device of await readDevicePushSubscriptions(database, { keyring }, accountId)) await push(device, message);
 */
export async function readDevicePushSubscriptions(
  database: Kysely<EventDatabase>,
  { keyring, schema = "calendar" }: DeviceSubscriptionContext,
  accountId: string,
): Promise<DevicePushSubscription[]> {
  const rows = await database
    .selectFrom("device_subscription")
    .select(["id", "endpoint_ciphertext", "p256dh_ciphertext", "auth_ciphertext"])
    .where("account_id", "=", accountId)
    .orderBy("created_at")
    .orderBy("id")
    .execute();
  const columns = deviceSubscriptionColumns(schema);
  return Promise.all(
    rows.map(async (row) => ({
      id: row.id,
      endpoint: await decryptField(keyring, { column: columns.endpoint, ciphertext: row.endpoint_ciphertext }),
      p256dh: await decryptField(keyring, { column: columns.p256dh, ciphertext: row.p256dh_ciphertext }),
      auth: await decryptField(keyring, { column: columns.auth, ciphertext: row.auth_ciphertext }),
    })),
  );
}

/**
 * Deletes one of an account's devices by its id (the person removed it). Answers false when the account has no
 * such device.
 *
 * @example
 * await deleteDeviceSubscription(database, { accountId, id });
 */
export async function deleteDeviceSubscription(
  database: Kysely<EventDatabase>,
  { accountId, id }: { accountId: string; id: string },
): Promise<boolean> {
  const deleted = await database
    .deleteFrom("device_subscription")
    .where("id", "=", id)
    .where("account_id", "=", accountId)
    .returning("id")
    .executeTakeFirst();
  return deleted !== undefined;
}

/**
 * Deletes the device with this endpoint, whoever's it is: for a push service's answer that the subscription is gone
 * (404 or 410). Answers false when no device has it.
 *
 * @example
 * if (response.status === 404 || response.status === 410) await deleteDeviceSubscriptionByEndpoint(database, { keyring }, endpoint);
 */
export async function deleteDeviceSubscriptionByEndpoint(
  database: Kysely<EventDatabase>,
  context: DeviceSubscriptionContext,
  endpoint: string,
): Promise<boolean> {
  const deleted = await database
    .deleteFrom("device_subscription")
    .where("endpoint_index", "=", await endpointIndex(context, endpoint))
    .returning("id")
    .executeTakeFirst();
  return deleted !== undefined;
}
