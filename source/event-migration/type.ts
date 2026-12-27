/** Where the calendar's readable tables go, and whose actions the audit columns record. */
export interface EventMigrationOptions {
  /** The product's schema, where encrypted-folder-web-library's `item` table already is (`calendar`). */
  schema: string;
  /** The table of whoever acts, which the audit columns reference (`account.application_account` by default). */
  actorTable?: string;
  /** The accounts' table, which the reminders' deliveries reference (`account.account` by default). */
  accountTable?: string;
}
