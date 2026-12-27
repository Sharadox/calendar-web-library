import { sql, type Kysely } from "kysely";
import { createTestFolderDatabase } from "@sharadox/encrypted-folder-web-library/test-folder-database";
import { migrateEvent } from "@sharadox/calendar-web-library/event-migrate";
import type { EventDatabase } from "@sharadox/calendar-web-library/event-database/type";
import type { TestEventDatabase } from "@sharadox/calendar-web-library/test-event-database/type";

const SEALED = { metadata_ciphertext: "e2e1.a.b.c", metadata_signature: "s", metadata_signing_public_key: "k" };

/**
 * A Postgres in memory (PGlite) with encrypted-folder-web-library's tables and the events' tables migrated into
 * `schema` (`calendar` unless told), and helpers to make folders, members and items directly, for tests of the
 * calendar's server pieces (and a site's) without the folder API.
 *
 * @example
 * const memory = await createTestEventDatabase();
 * const { folderId } = await memory.createFolder();
 * const itemId = await memory.createItem(folderId);
 * await memory.close();
 */
export async function createTestEventDatabase({
  schema = "calendar",
}: { schema?: string } = {}): Promise<TestEventDatabase> {
  const memory = await createTestFolderDatabase({ schema });
  await migrateEvent(memory.database, { schema });
  const database = memory.database as never as Kysely<EventDatabase>;
  const addMember: TestEventDatabase["addMember"] = async (folderId, state = {}) => {
    const accountId = await memory.createAccount();
    await database.transaction().execute(async (transaction) => {
      const member = await transaction
        .insertInto("folder_member")
        .values({ folder_id: folderId })
        .returning("id")
        .executeTakeFirstOrThrow();
      await transaction
        .insertInto("folder_member_account")
        .values({ folder_member_id: member.id, account_id: accountId })
        .execute();
      if (state.invitation)
        await transaction.insertInto("folder_member_invitation").values({ folder_member_id: member.id }).execute();
      if (state.former)
        await transaction.insertInto("folder_member_former").values({ folder_member_id: member.id }).execute();
    });
    return accountId;
  };
  return {
    database,
    close: memory.close,
    createFolder: async () => {
      const accountId = await memory.createAccount();
      const folderId = await memory.database.transaction().execute(async (transaction) => {
        const folder = await transaction
          .insertInto("folder")
          .values({ id: sql<string>`uuidv7()` as never, ...SEALED })
          .returning("id")
          .executeTakeFirstOrThrow();
        await transaction.insertInto("folder_owner").values({ folder_id: folder.id, account_id: accountId }).execute();
        await transaction.insertInto("folder_key").values({ folder_id: folder.id, generation: 1 }).execute();
        const member = await transaction
          .insertInto("folder_member")
          .values({ folder_id: folder.id })
          .returning("id")
          .executeTakeFirstOrThrow();
        await transaction
          .insertInto("folder_member_account")
          .values({ folder_member_id: member.id, account_id: accountId })
          .execute();
        return folder.id;
      });
      return { folderId, accountId };
    },
    addMember,
    addAccessMember: async (folderId) => {
      const accessId = await memory.createAccess();
      await memory.database.transaction().execute(async (transaction) => {
        const member = await transaction
          .insertInto("folder_member")
          .values({ folder_id: folderId })
          .returning("id")
          .executeTakeFirstOrThrow();
        await transaction
          .insertInto("folder_member_access")
          .values({ folder_member_id: member.id, access_id: accessId })
          .execute();
      });
      return accessId;
    },
    createItem: async (folderId) => {
      const item = await database
        .insertInto("item")
        .values({ id: sql<string>`uuidv7()` as never, folder_id: folderId })
        .returning("id")
        .executeTakeFirstOrThrow();
      return item.id;
    },
    trashItem: async (itemId) => {
      await database.insertInto("item_deleted").values({ item_id: itemId }).execute();
    },
    setActor: async () => {
      const actorId = await memory.createActor();
      await sql`select set_config(${`${schema}.actor`}, ${actorId}, false)`.execute(memory.database);
      return actorId;
    },
  };
}
