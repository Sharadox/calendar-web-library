import type { Kysely } from "kysely";
import type { EventDatabase } from "@sharadox/calendar-web-library/event-database/type";

/** A migrated calendar database in memory (folders and events), with helpers to make what a test needs. */
export interface TestEventDatabase {
  database: Kysely<EventDatabase>;
  close: () => Promise<void>;
  /** Makes a folder owned by a new account (its accepted member), returning both ids. */
  createFolder: () => Promise<{ folderId: string; accountId: string }>;
  /** Adds an account member to a folder: accepted unless `invitation`, current unless `former`. */
  addMember: (folderId: string, state?: { invitation?: boolean; former?: boolean }) => Promise<string>;
  /** Adds an artificial-intelligence Access member to a folder. */
  addAccessMember: (folderId: string) => Promise<string>;
  /** Makes an item in a folder, returning its id. */
  createItem: (folderId: string) => Promise<string>;
  /** Puts an item in the trash. */
  trashItem: (itemId: string) => Promise<void>;
  /** Makes a stand-in Application Account and sets it as the actor of the audit columns from now on. */
  setActor: () => Promise<string>;
}
