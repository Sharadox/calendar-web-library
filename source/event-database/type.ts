import type { ColumnType, Generated } from "kysely";

/** The four audit columns every table has, filled by the audit trigger. */
interface Audit {
  created_at: Generated<Date>;
  created_by: ColumnType<string | null, string | undefined, never>;
  last_updated_at: ColumnType<Date | null, never, never>;
  last_updated_by: ColumnType<string | null, never, never>;
}

/** A row linking one thing, with an id the database makes. */
type Row<Columns> = Audit & { id: Generated<string> } & Columns;

/**
 * The calendar's readable tables (from `createEventMigrations`), and the folder tables it reads (from
 * encrypted-folder-web-library), as Kysely sees them in the product's schema, first in the search path.
 */
export interface EventDatabase {
  event_time: Row<{ item_id: string; starts_at: Date; ends_at: Date; time_zone: string }>;
  event_all_day: Row<{ item_id: string }>;
  event_recurrence: Row<{ item_id: string; rule: string }>;
  event_recurrence_end: Row<{ item_id: string; ends_at: Date }>;
  event_recurrence_exclusion: Row<{ item_id: string; excluded_at: Date }>;
  event_reminder: Row<{ item_id: string; offset_seconds: number }>;
  event_reminder_sent: Row<{ event_reminder_id: string; occurrence_starts_at: Date }>;
  event_reminder_delivery: Row<{ event_reminder_id: string; occurrence_starts_at: Date; account_id: string }>;
  event_reminder_contact: Row<{ event_reminder_id: string; account_id: string }>;
  event_reminder_application: Row<{ event_reminder_id: string; account_id: string }>;
  event_reminder_device: Row<{ event_reminder_id: string; account_id: string }>;
  event_reminder_default_contact: Row<{ account_id: string }>;
  event_reminder_default_application: Row<{ account_id: string }>;
  event_reminder_default_device: Row<{ account_id: string }>;
  event_reminder_delivery_contact: Row<{ event_reminder_delivery_id: string }>;
  event_reminder_delivery_application: Row<{ event_reminder_delivery_id: string }>;
  event_reminder_delivery_device: Row<{ event_reminder_delivery_id: string }>;
  device_subscription: Row<{
    account_id: string;
    endpoint_ciphertext: string;
    endpoint_index: string;
    p256dh_ciphertext: string;
    auth_ciphertext: string;
    label_ciphertext: string;
  }>;
  item: Row<{ folder_id: string }>;
  folder_owner: Row<{ folder_id: string; account_id: string }>;
  item_deleted: Row<{ item_id: string }>;
  folder_member: Row<{ folder_id: string }>;
  folder_member_account: Row<{ folder_member_id: string; account_id: string }>;
  folder_member_invitation: Row<{ folder_member_id: string }>;
  folder_member_former: Row<{ folder_member_id: string }>;
}
