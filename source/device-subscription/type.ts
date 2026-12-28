import type { FieldKeyring } from "@sharadox/field-encryption-web-library/field-keyring/type";
import type { FieldColumn } from "@sharadox/field-encryption-web-library/field-column/type";

/** The keys the device columns are encrypted with, and the schema they live in (`calendar` unless told). */
export type DeviceSubscriptionContext = { keyring: FieldKeyring; schema?: string };

/**
 * A browser's Web Push subscription (`PushSubscription.toJSON()`: its `endpoint` and `keys.p256dh`, `keys.auth`), the
 * account it reaches, and the device's label the person reads ("Firefox on Linux").
 */
export type DeviceSubscriptionInput = {
  accountId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  label: string;
};

/** A device as its person sees it in a list: never its endpoint or keys. `createdAt` is an ISO instant. */
export type DeviceSubscriptionSummary = { id: string; label: string; createdAt: string };

/** What a Web Push sender needs for one device (server only, never shown). */
export type DevicePushSubscription = { id: string; endpoint: string; p256dh: string; auth: string };

/** The field-encryption columns (`<schema>.device_subscription.<column>`) of the device's encrypted values. */
export type DeviceSubscriptionColumns = Record<"endpoint" | "p256dh" | "auth" | "label", FieldColumn>;
