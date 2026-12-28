import { expect, test } from "vitest";
import { createFolderClient } from "@sharadox/end-to-end-encryption-web-library/folder-client";
import { FolderApiError } from "@sharadox/end-to-end-encryption-web-library/folder-api-error";
import { createTestFolderServer } from "@sharadox/end-to-end-encryption-web-library/test-folder-server";
import { createCalendarClient } from "@sharadox/calendar-web-library/calendar-client";
import { formatIcs } from "@sharadox/calendar-web-library/ics-format";
import type { EventContent } from "@sharadox/calendar-web-library/event-content/type";
import type { EventSchedule } from "@sharadox/calendar-web-library/event-schedule/type";

const setUp = async (pageSize?: number) => {
  const server = createTestFolderServer();
  const owner = await server.addAccount("owner");
  const folderClient = createFolderClient({
    address: "https://calendar.example",
    token: owner.token,
    fetch: server.fetch,
    identity: owner.identity,
  });
  const calendar = createCalendarClient({
    folderClient,
    productId: "-//Example//Calendar//EN",
    timeZone: "Europe/Lisbon",
    pageSize,
  });
  return { server, folderClient, calendar };
};

const content = (title: string, uid = ""): EventContent => ({
  version: 1,
  title,
  notes: "",
  place: "",
  guests: [],
  uid,
});
const schedule = (start: string, extra: Partial<EventSchedule> = {}): EventSchedule => ({
  start,
  end: new Date(Date.parse(start) + 3_600_000).toISOString().replace(".000Z", "Z"),
  timeZone: "Europe/Lisbon",
  allDay: false,
  rule: null,
  exclusions: [],
  reminders: [],
  ...extra,
});

test("creates, lists, renames and deletes calendars, their metadata end-to-end encrypted", async () => {
  const { server, folderClient, calendar } = await setUp();
  const work = await calendar.calendarCreate({ name: "Work", color: "#3366ff", description: "" });
  expect(JSON.stringify(server.stored())).not.toContain("Work");
  expect(await calendar.calendarList()).toEqual([
    expect.objectContaining({ id: work, metadata: { name: "Work", color: "#3366ff", description: "" }, owner: true }),
  ]);
  await calendar.calendarRename(work, { name: "Job", color: "#ff0000", description: "Paid" });
  expect((await calendar.calendarList())[0]!.metadata).toEqual({ name: "Job", color: "#ff0000", description: "Paid" });
  await calendar.calendarDelete(work);
  expect(await calendar.calendarList()).toEqual([]);
  await folderClient.folderCreate({ metadata: { name: "Not a calendar" } });
  expect(await calendar.calendarList()).toEqual([]);
});

test("refuses calendar metadata, event content or a schedule of the wrong shape before sending anything", async () => {
  const { calendar } = await setUp();
  await expect(calendar.calendarCreate({ name: "", color: "#000", description: "" })).rejects.toThrow();
  const folderId = await calendar.calendarCreate({ name: "Work", color: "#000", description: "" });
  await expect(
    calendar.eventCreate(folderId, { ...content("x"), title: undefined } as never, schedule("2027-01-04T10:00:00Z")),
  ).rejects.toThrow();
  await expect(
    calendar.eventCreate(folderId, content("x"), schedule("2027-01-04T10:00:00Z", { rule: "FREQ=HOURLY" })),
  ).rejects.toThrow();
});

test("keeps an event's content encrypted and its schedule readable, and reads, writes, moves, deletes and restores it", async () => {
  const { server, calendar } = await setUp();
  const work = await calendar.calendarCreate({ name: "Work", color: "#3366ff", description: "" });
  const home = await calendar.calendarCreate({ name: "Home", color: "#00aa00", description: "" });
  const dentist = schedule("2027-01-04T10:00:00Z", { reminders: [600] });
  const eventId = await calendar.eventCreate(work, content("Dentist"), dentist);
  expect(JSON.stringify(server.stored())).not.toContain("Dentist");
  expect(server.storedReadable(eventId)).toEqual(dentist);
  expect(await calendar.eventRead(eventId)).toEqual({
    id: eventId,
    folderId: work,
    content: content("Dentist"),
    schedule: dentist,
    deleted: false,
  });
  const moved = schedule("2027-01-05T10:00:00Z");
  await calendar.eventWrite(eventId, content("Dentist (moved)"), moved);
  expect(await calendar.eventRead(eventId)).toMatchObject({ content: { title: "Dentist (moved)" }, schedule: moved });
  await calendar.eventMove(eventId, home);
  expect((await calendar.eventRead(eventId)).folderId).toBe(home);
  await calendar.eventDelete(eventId);
  expect((await calendar.eventRead(eventId)).deleted).toBe(true);
  await calendar.eventRestore(eventId);
  expect((await calendar.eventRead(eventId)).deleted).toBe(false);
});

test("lists the events touching a range, from every calendar or the ones asked, without deleted ones or other items", async () => {
  const { folderClient, calendar } = await setUp();
  const work = await calendar.calendarCreate({ name: "Work", color: "#3366ff", description: "" });
  const home = await calendar.calendarCreate({ name: "Home", color: "#00aa00", description: "" });
  const standup = await calendar.eventCreate(
    work,
    content("Standup"),
    schedule("2027-01-04T09:00:00Z", { rule: "FREQ=DAILY" }),
  );
  const old = await calendar.eventCreate(work, content("Old"), schedule("2026-01-04T09:00:00Z"));
  const holiday = await calendar.eventCreate(home, content("Holiday"), {
    ...schedule("2027-03-01T00:00:00Z"),
    start: "2027-03-01",
    end: "2027-03-02",
    allDay: true,
  });
  const trashed = await calendar.eventCreate(home, content("Trashed"), schedule("2027-03-01T09:00:00Z"));
  await calendar.eventDelete(trashed);
  await folderClient.itemCreate({ folderId: home, content: { note: "not an event" } });
  await folderClient.itemCreate({ folderId: home, content: content("No schedule") });
  const range = { from: "2027-03-01T00:00:00Z", to: "2027-03-02T00:00:00Z" };
  const ids = async (input: Parameters<typeof calendar.eventList>[0]) =>
    (await calendar.eventList(input)).map(({ id }) => id).sort();
  expect(await ids(range)).toEqual([standup, holiday].sort());
  expect(await ids({ ...range, folderIds: [work] })).toEqual([standup]);
  expect(await ids({ from: "2026-01-01T00:00:00Z", to: "2026-02-01T00:00:00Z" })).toEqual([old]);
});

test("reads every page of a large calendar", async () => {
  const { calendar } = await setUp(2);
  const work = await calendar.calendarCreate({ name: "Work", color: "#3366ff", description: "" });
  for (let day = 1; day <= 3; day += 1)
    await calendar.eventCreate(work, content(`Day ${day}`), schedule(`2027-01-0${day}T09:00:00Z`));
  const listed = await calendar.eventList({ from: "2027-01-01T00:00:00Z", to: "2027-01-31T00:00:00Z" });
  expect(listed.map(({ content: { title } }) => title).sort()).toEqual(["Day 1", "Day 2", "Day 3"]);
});

test("imports an ICS file once: events already there by UID aren't imported again", async () => {
  const { calendar } = await setUp();
  const work = await calendar.calendarCreate({ name: "Work", color: "#3366ff", description: "" });
  const text = formatIcs(
    [
      { content: content("Dentist", "dentist@example.com"), schedule: schedule("2027-01-04T10:00:00Z") },
      { content: content("Lunch", "lunch@example.com"), schedule: schedule("2027-01-05T12:00:00Z") },
      { content: content("Given a UID on export"), schedule: schedule("2027-01-06T12:00:00Z") },
    ],
    { productId: "-//Other//EN" },
  );
  const withExtra = text.replace(
    "END:VCALENDAR",
    "BEGIN:VEVENT\r\nUID:broken\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nDTSTART:20270107T120000Z\r\nSUMMARY:No UID\r\nEND:VEVENT\r\nEND:VCALENDAR",
  );
  const first = await calendar.icsImport(work, withExtra);
  expect(first.created).toHaveLength(4);
  expect(first.duplicates).toBe(0);
  expect(first.skipped).toEqual([{ reason: "missing-start", line: expect.any(Number) }]);
  const again = await calendar.icsImport(work, withExtra);
  expect(again.created).toHaveLength(1);
  expect(again.duplicates).toBe(3);
  expect((await calendar.eventRead(again.created[0]!)).content.title).toBe("No UID");
});

test("exports a calendar's events as ICS, deleted ones left out", async () => {
  const { calendar } = await setUp();
  const work = await calendar.calendarCreate({ name: "Work", color: "#3366ff", description: "" });
  const eventId = await calendar.eventCreate(work, content("Dentist"), schedule("2027-01-04T10:00:00Z"));
  const trashed = await calendar.eventCreate(work, content("Trashed"), schedule("2027-01-05T10:00:00Z"));
  await calendar.eventDelete(trashed);
  const text = await calendar.icsExport(work);
  expect(text).toContain("PRODID:-//Example//Calendar//EN\r\n");
  expect(text).toContain("X-WR-CALNAME:Work\r\n");
  expect(text).toContain(`UID:${eventId}\r\n`);
  expect(text).toContain("SUMMARY:Dentist\r\n");
  expect(text).not.toContain("Trashed");
});

test("refuses to read an item that isn't an event as one", async () => {
  const { folderClient, calendar } = await setUp();
  const work = await calendar.calendarCreate({ name: "Work", color: "#3366ff", description: "" });
  const itemId = await folderClient.itemCreate({ folderId: work, content: { note: "not an event" } });
  await expect(calendar.eventRead(itemId)).rejects.toThrow(`item ${itemId} isn't an event`);
});

test("leaves out calendars shared with it but not accepted yet", async () => {
  const server = createTestFolderServer();
  const owner = await server.addAccount("owner");
  const friend = await server.addAccount("friend");
  const client = (user: typeof owner) =>
    createCalendarClient({
      folderClient: createFolderClient({
        address: "https://calendar.example",
        token: user.token,
        fetch: server.fetch,
        identity: user.identity,
      }),
      productId: "x",
    });
  const shared = await client(owner).calendarCreate({ name: "Family", color: "#000", description: "" });
  const ownerFolders = createFolderClient({
    address: "https://calendar.example",
    token: owner.token,
    fetch: server.fetch,
    identity: owner.identity,
  });
  await ownerFolders.memberAdd({
    folderId: shared,
    identifier: "friend",
    permission: { write: false, delete: false, share: false },
  });
  expect(await client(friend).eventList({ from: "2027-01-01T00:00:00Z", to: "2027-02-01T00:00:00Z" })).toEqual([]);
});

test("names a pending calendar's sharer by the inviter, a member with Share who isn't the owner, with the inviter's fingerprint", async () => {
  const server = createTestFolderServer();
  const owner = await server.addAccount("owner");
  const helper = await server.addAccount("helper");
  const friend = await server.addAccount("friend");
  const folders = (user: typeof owner) =>
    createFolderClient({
      address: "https://calendar.example",
      token: user.token,
      fetch: server.fetch,
      identity: user.identity,
    });
  const calendarOf = (user: typeof owner) => createCalendarClient({ folderClient: folders(user), productId: "x" });
  const shared = await calendarOf(owner).calendarCreate({ name: "Family", color: "#000", description: "" });
  await folders(owner).memberAdd({
    folderId: shared,
    identifier: "helper",
    permission: { write: true, delete: false, share: true },
  });
  await folders(helper).memberAccept({ folderId: shared });
  const { fingerprint: friendFingerprint } = await folders(helper).memberAdd({
    folderId: shared,
    identifier: "friend",
    permission: { write: false, delete: false, share: false },
  });
  expect(friendFingerprint).toBeTruthy();
  const members = await folders(owner).memberList({ folderId: shared });
  const helperFingerprint = members.find(({ identifier }) => identifier === "helper")!.fingerprint;
  const ownerFingerprint = members.find(({ owner: isOwner }) => isOwner)!.fingerprint;
  expect(helperFingerprint).not.toBe(ownerFingerprint);

  const friendCalendar = calendarOf(friend);
  const [pending] = await friendCalendar.calendarList();
  expect(pending).toMatchObject({ id: shared, invitation: true, inviter: { fingerprint: helperFingerprint } });
  expect(await friendCalendar.calendarSharerRead(pending!)).toEqual({
    identifier: "helper",
    fingerprint: helperFingerprint,
  });
  // Without memberId, the signing key finds the same member.
  const byKey = { signingPublicKey: pending!.inviter.signingPublicKey, fingerprint: pending!.inviter.fingerprint };
  expect(await friendCalendar.calendarSharerRead({ ...pending!, inviter: byKey })).toEqual({
    identifier: "helper",
    fingerprint: helperFingerprint,
  });
  // An inviter no member holds is refused, never shown as someone else.
  await expect(
    friendCalendar.calendarSharerRead({
      ...pending!,
      inviter: { signingPublicKey: "unknown", fingerprint: helperFingerprint },
    }),
  ).rejects.toThrow(TypeError);
});

const personal = { name: "Personal", color: "#3366ff", description: "" };

test("creates a calendar as the account's default, or not, and marks the default in the list", async () => {
  const { calendar } = await setUp();
  const work = await calendar.calendarCreate({ name: "Work", color: "#000000", description: "" });
  const home = await calendar.calendarCreate(personal, { default: true });
  const list = await calendar.calendarList();
  expect(list.find(({ id }) => id === work)!.default).toBe(false);
  expect(list.find(({ id }) => id === home)!.default).toBe(true);
  await expect(calendar.calendarCreate(personal, { default: true })).rejects.toMatchObject({
    status: 409,
    reason: "default-exists",
  });
});

test("ensures the Personal calendar: the first call creates it as the default, the next returns the same", async () => {
  const { calendar } = await setUp();
  await calendar.calendarCreate({ name: "Work", color: "#000000", description: "" });
  const first = await calendar.calendarPersonalEnsure({ metadata: personal });
  expect(first).toEqual(expect.objectContaining({ metadata: personal, default: true, owner: true }));
  const second = await calendar.calendarPersonalEnsure({ metadata: { ...personal, name: "Other" } });
  expect(second.id).toBe(first.id);
  expect(second.metadata).toEqual(personal);
  expect(await calendar.calendarList()).toHaveLength(2);
});

test("ensures the Personal calendar once when two tabs ask at the same time", async () => {
  const { calendar, folderClient } = await setUp();
  const [one, two] = await Promise.all([
    calendar.calendarPersonalEnsure({ metadata: personal }),
    calendar.calendarPersonalEnsure({ metadata: personal }),
  ]);
  expect(one.id).toBe(two.id);
  expect(await folderClient.folderList()).toHaveLength(1);
});

test("ensures the Personal calendar after losing the race to another tab, reading the default that tab made", async () => {
  const { folderClient } = await setUp();
  const made = await folderClient.folderCreate({ metadata: personal, default: true });
  let reads = 0;
  // This tab read the list before the other tab's default was there.
  const folderList = async () => (reads++ === 0 ? [] : folderClient.folderList());
  const calendar = createCalendarClient({
    folderClient: { ...folderClient, folderList },
    productId: "-//Example//Calendar//EN",
  });
  expect((await calendar.calendarPersonalEnsure({ metadata: personal })).id).toBe(made);
  expect(await folderClient.folderList()).toHaveLength(1);
});

test("rethrows any other refusal while ensuring the Personal calendar, and refuses a default that isn't a calendar", async () => {
  const { folderClient, calendar } = await setUp();
  const refused = createCalendarClient({
    folderClient: {
      ...folderClient,
      folderCreate: () => Promise.reject(new FolderApiError(409, "conflict")),
    },
    productId: "-//Example//Calendar//EN",
  });
  await expect(refused.calendarPersonalEnsure({ metadata: personal })).rejects.toMatchObject({ reason: "conflict" });
  const broken = createCalendarClient({
    folderClient: { ...folderClient, folderCreate: () => Promise.reject(new Error("offline")) },
    productId: "-//Example//Calendar//EN",
  });
  await expect(broken.calendarPersonalEnsure({ metadata: personal })).rejects.toThrow("offline");
  await expect(calendar.calendarPersonalEnsure({ metadata: { ...personal, name: "" } })).rejects.toThrow();
  await folderClient.folderCreate({ metadata: { name: "Not a calendar" }, default: true });
  await expect(calendar.calendarPersonalEnsure({ metadata: personal })).rejects.toThrow(
    "the account's default folder isn't a calendar",
  );
  expect(await folderClient.folderList()).toHaveLength(1);
});

test("never takes another product's folder for a calendar: it isn't listed, and its events can't be listed or exported", async () => {
  const server = createTestFolderServer();
  const owner = await server.addAccount("owner");
  const friend = await server.addAccount("friend");
  const folders = (user: typeof owner) =>
    createFolderClient({
      address: "https://calendar.example",
      token: user.token,
      fetch: server.fetch,
      identity: user.identity,
    });
  const calendar = createCalendarClient({ folderClient: folders(owner), productId: "x" });
  const vault = await folders(owner).folderCreate({ metadata: { name: "Vault", kind: "vault" } });
  // Even an item shaped like an event isn't read as one from a folder that isn't a calendar.
  await folders(owner).itemCreate({
    folderId: vault,
    content: content("Bank"),
    readable: schedule("2027-01-04T10:00:00Z"),
  });
  const shared = await folders(friend).folderCreate({ metadata: { name: "Shared Vault", kind: "vault" } });
  await folders(friend).memberAdd({
    folderId: shared,
    identifier: "owner",
    permission: { write: false, delete: false, share: false },
  });
  expect((await folders(owner).folderList()).map(({ id }) => id).sort()).toEqual([vault, shared].sort());
  expect(await calendar.calendarList()).toEqual([]);
  const range = { from: "2027-01-01T00:00:00Z", to: "2027-02-01T00:00:00Z" };
  expect(await calendar.eventList(range)).toEqual([]);
  for (const folderId of [vault, shared]) {
    await expect(calendar.eventList({ ...range, folderIds: [folderId] })).rejects.toThrow(
      `folder ${folderId} isn't a calendar`,
    );
    await expect(calendar.icsExport(folderId)).rejects.toThrow(`folder ${folderId} isn't a calendar`);
  }
});

/** A calendar of the owner's shared with a writer who may not share and a member who then leaves (their account deleted). */
const leftCalendar = async () => {
  const server = createTestFolderServer();
  const users = {
    owner: await server.addAccount("owner"),
    writer: await server.addAccount("writer"),
    leaver: await server.addAccount("leaver"),
  };
  const folders = (user: keyof typeof users) =>
    createFolderClient({
      address: "https://calendar.example",
      token: users[user].token,
      fetch: server.fetch,
      identity: users[user].identity,
    });
  const calendarOf = (user: keyof typeof users) =>
    createCalendarClient({ folderClient: folders(user), productId: "x", timeZone: "Europe/Lisbon" });
  const owner = calendarOf("owner");
  const writer = calendarOf("writer");
  const family = await owner.calendarCreate({ name: "Family", color: "#000", description: "" });
  const dinner = await owner.eventCreate(family, content("Dinner"), schedule("2027-01-04T19:00:00Z"));
  await folders("owner").memberAdd({
    folderId: family,
    identifier: "writer",
    permission: { write: true, delete: true, share: false },
  });
  await folders("writer").memberAccept({ folderId: family });
  await folders("owner").memberAdd({
    folderId: family,
    identifier: "leaver",
    permission: { write: true, delete: false, share: false },
  });
  await folders("leaver").memberAccept({ folderId: family });
  const lunch = await calendarOf("leaver").eventCreate(family, content("Lunch"), schedule("2027-01-04T12:00:00Z"));
  server.deleteMember("leaver");
  return { server, owner, writer, family, dinner, lunch };
};

/** What a refused promise threw. */
const thrown = (promise: Promise<unknown>) =>
  promise.then(
    () => null,
    (error: unknown) => error,
  );

test("a member who leaves marks the calendar for a new key; calendarRotate gives it, and writes work again", async () => {
  const { owner, writer, family, dinner } = await leftCalendar();
  expect((await owner.calendarList())[0]).toMatchObject({ id: family, rotation: true, permission: { share: true } });
  expect((await writer.calendarList())[0]).toMatchObject({ id: family, rotation: true, permission: { share: false } });
  // Reads stay while it waits.
  expect((await writer.eventRead(dinner)).content.title).toBe("Dinner");
  await owner.calendarRotate(family);
  expect((await writer.calendarList())[0]!.rotation).toBe(false);
  await writer.eventWrite(dinner, content("Dinner at Eight"), schedule("2027-01-04T20:00:00Z"));
  expect((await owner.eventRead(dinner)).content.title).toBe("Dinner at Eight");
  // Deleting never waited; nothing pending now: a conflict, as the folder client says.
  await writer.eventDelete(dinner);
  await expect(owner.calendarRotate(family)).rejects.toMatchObject({ status: 409 });
});

test("a write refused while the key waits is marked: renew (a member who shares) or wait (one who can't)", async () => {
  const { owner, writer, family, dinner } = await leftCalendar();
  expect(await thrown(owner.eventCreate(family, content("Lunch"), schedule("2027-01-05T12:00:00Z")))).toMatchObject({
    status: 409,
    rotation: "renew",
  });
  for (const write of [
    () => writer.eventCreate(family, content("Lunch"), schedule("2027-01-05T12:00:00Z")),
    () => writer.eventWrite(dinner, content("Supper"), schedule("2027-01-04T19:00:00Z")),
    () =>
      writer.icsImport(
        family,
        formatIcs([{ id: "one", content: content("Imported", "u-1"), schedule: schedule("2027-01-06T09:00:00Z") }], {
          productId: "x",
          name: "x",
        }),
      ),
  ])
    expect(await thrown(write())).toMatchObject({ status: 409, rotation: "wait" });
  // Moving into it waits too (the target's rotation refuses a move).
  const mine = await writer.calendarCreate({ name: "Mine", color: "#000", description: "" });
  const lunch = await writer.eventCreate(mine, content("Lunch"), schedule("2027-01-05T12:00:00Z"));
  expect(await thrown(writer.eventMove(lunch, family))).toMatchObject({ rotation: "wait" });
});

test("any other refusal goes through unmarked: another status, a conflict without a rotation, or one it can't place", async () => {
  const conflict = () => new FolderApiError(409, "conflict");
  const folder = (rotation: boolean) => ({
    id: "family",
    generation: 1,
    metadata: { name: "Family", color: "#000", description: "" },
    permission: { write: true, delete: true, share: true },
    owner: true,
    rotation,
    invitation: false,
    default: false,
    inviter: { signingPublicKey: "", fingerprint: "" },
  });
  const stub = (overrides: Record<string, unknown>) =>
    createCalendarClient({
      folderClient: {
        folderList: async () => [folder(false)],
        itemRead: async () => {
          throw new Error("offline");
        },
        ...overrides,
      } as never,
      productId: "x",
    });
  const forbidden = new FolderApiError(403, "forbidden");
  const refusing = (error: unknown) => async () => {
    throw error;
  };
  expect(
    await thrown(
      stub({ itemCreate: refusing(forbidden) }).eventCreate("family", content("A"), schedule("2027-01-04T09:00:00Z")),
    ),
  ).toBe(forbidden);
  expect(
    await thrown(
      stub({ itemCreate: refusing(new Error("x")) }).eventCreate(
        "family",
        content("A"),
        schedule("2027-01-04T09:00:00Z"),
      ),
    ),
  ).not.toHaveProperty("rotation");
  const other = new FolderApiError(409, "default-exists");
  expect(
    await thrown(
      stub({ folderRename: refusing(other) }).calendarRename("family", { name: "A", color: "#000", description: "" }),
    ),
  ).not.toHaveProperty("rotation");
  expect(
    await thrown(
      stub({ itemCreate: refusing(conflict()) }).eventCreate("family", content("A"), schedule("2027-01-04T09:00:00Z")),
    ),
  ).not.toHaveProperty("rotation");
  expect(
    await thrown(
      stub({ itemCreate: refusing(conflict()) }).eventCreate("gone", content("A"), schedule("2027-01-04T09:00:00Z")),
    ),
  ).not.toHaveProperty("rotation");
  // The event's calendar can't be read: the refusal stands as it came.
  const unplaced = conflict();
  expect(
    await thrown(
      stub({ itemWrite: refusing(unplaced), folderList: async () => [folder(true)] }).eventWrite(
        "event",
        content("A"),
        schedule("2027-01-04T09:00:00Z"),
      ),
    ),
  ).toBe(unplaced);
  expect(unplaced).not.toHaveProperty("rotation");
  // Placed through the event's own calendar.
  const placed = stub({
    itemWrite: refusing(conflict()),
    folderList: async () => [folder(true)],
    itemRead: async () => ({ id: "event", folderId: "family" }),
  });
  expect(await thrown(placed.eventWrite("event", content("A"), schedule("2027-01-04T09:00:00Z")))).toMatchObject({
    rotation: "renew",
  });
});

/** A folder client whose writes answer 409 `rotation` (encrypted-folder-web-library 0.7's own reason), counting reads. */
const rotating = (share: boolean) => {
  const calls = { folderList: 0, itemRead: 0 };
  const refuse = async () => {
    throw new FolderApiError(409, "rotation");
  };
  const folderClient = {
    folderList: async () => {
      calls.folderList += 1;
      return [
        {
          id: "family",
          generation: 1,
          metadata: { name: "Family", color: "#000", description: "" },
          permission: { write: true, delete: true, share },
          owner: share,
          rotation: true,
          invitation: false,
          default: false,
          inviter: { signingPublicKey: "", fingerprint: "" },
        },
      ];
    },
    itemRead: async () => {
      calls.itemRead += 1;
      return {
        id: "event",
        folderId: "family",
        content: content("Dinner"),
        readable: schedule("2027-01-04T19:00:00Z"),
        deleted: false,
      };
    },
    itemList: async () => ({
      items: [
        {
          id: "event",
          folderId: "family",
          content: content("Dinner"),
          readable: schedule("2027-01-04T19:00:00Z"),
          deleted: false,
        },
      ],
      nextCursor: null,
    }),
    itemCreate: refuse,
    itemWrite: refuse,
    itemMove: refuse,
  };
  return { calls, calendar: createCalendarClient({ folderClient: folderClient as never, productId: "x" }) };
};

test("a 409 rotation is marked from the calendar already read here, with no read again: renew or wait", async () => {
  for (const [share, mark] of [
    [true, "renew"],
    [false, "wait"],
  ] as const) {
    const { calls, calendar } = rotating(share);
    await calendar.calendarList();
    await calendar.eventList({ from: "2027-01-01T00:00:00Z", to: "2027-02-01T00:00:00Z" });
    const before = { ...calls };
    expect(await thrown(calendar.eventCreate("family", content("A"), schedule("2027-01-05T09:00:00Z")))).toMatchObject({
      status: 409,
      reason: "rotation",
      rotation: mark,
    });
    expect(await thrown(calendar.eventWrite("event", content("B"), schedule("2027-01-05T09:00:00Z")))).toMatchObject({
      rotation: mark,
    });
    expect(await thrown(calendar.eventMove("event", "family"))).toMatchObject({ rotation: mark });
    expect(calls).toEqual(before);
  }
});

test("a 409 rotation with nothing read here yet reads the calendars (and the event's place) once, then marks it", async () => {
  const { calls, calendar } = rotating(true);
  expect(await thrown(calendar.eventCreate("family", content("A"), schedule("2027-01-05T09:00:00Z")))).toMatchObject({
    rotation: "renew",
  });
  expect(calls).toEqual({ folderList: 1, itemRead: 0 });
  const fresh = rotating(false);
  expect(
    await thrown(fresh.calendar.eventWrite("event", content("B"), schedule("2027-01-05T09:00:00Z"))),
  ).toMatchObject({
    rotation: "wait",
  });
  expect(fresh.calls).toEqual({ folderList: 1, itemRead: 1 });
  // Read once, the event's place is known: a second refusal reads nothing.
  expect(
    await thrown(fresh.calendar.eventWrite("event", content("B"), schedule("2027-01-05T09:00:00Z"))),
  ).toMatchObject({
    rotation: "wait",
  });
  expect(fresh.calls).toEqual({ folderList: 1, itemRead: 1 });
  // A calendar that isn't one of this account's, even read again, stays unmarked.
  const unknown = await thrown(fresh.calendar.eventCreate("elsewhere", content("A"), schedule("2027-01-05T09:00:00Z")));
  expect(unknown).toMatchObject({ reason: "rotation" });
  expect(unknown).not.toHaveProperty("rotation");
  expect(fresh.calls.folderList).toBe(2);
});

test("a 409 rotation it can't place stays as it came: the event's place or the calendars can't be read", async () => {
  const refusal = new FolderApiError(409, "rotation");
  const offline = async () => {
    throw new Error("offline");
  };
  const calendar = createCalendarClient({
    folderClient: {
      folderList: offline,
      itemRead: offline,
      itemCreate: async () => {
        throw refusal;
      },
      itemWrite: async () => {
        throw refusal;
      },
    } as never,
    productId: "x",
  });
  expect(await thrown(calendar.eventWrite("event", content("B"), schedule("2027-01-05T09:00:00Z")))).toBe(refusal);
  expect(await thrown(calendar.eventCreate("family", content("A"), schedule("2027-01-05T09:00:00Z")))).toBe(refusal);
  expect(refusal).not.toHaveProperty("rotation");
  // A 409 of another reason is neither: thrown as it came.
  const other = new FolderApiError(409, "something-new");
  const another = createCalendarClient({
    folderClient: {
      itemCreate: async () => {
        throw other;
      },
    } as never,
    productId: "x",
  });
  expect(await thrown(another.eventCreate("family", content("A"), schedule("2027-01-05T09:00:00Z")))).toBe(other);
  expect(other).not.toHaveProperty("rotation");
});

test("an event written by a member whose account was deleted still opens: its keys stay with the calendar", async () => {
  const { owner, writer, family, lunch } = await leftCalendar();
  const range = { from: "2027-01-04T00:00:00Z", to: "2027-01-05T00:00:00Z" };
  expect((await owner.eventList(range)).map((event) => event.content.title).sort()).toEqual(["Dinner", "Lunch"]);
  expect((await writer.eventRead(lunch)).content.title).toBe("Lunch");
  await owner.calendarRotate(family);
  expect((await owner.eventRead(lunch)).content.title).toBe("Lunch");
  expect(owner.eventUnverifiedRead()).toEqual([]);
});

test("an event that fails its check is never shown and never closes its calendar: eventUnverifiedRead lists it", async () => {
  const { server, calendar } = await setUp();
  const home = await calendar.calendarCreate({ name: "Home", color: "#000", description: "" });
  const work = await calendar.calendarCreate({ name: "Work", color: "#000", description: "" });
  const one = await calendar.eventCreate(home, content("One"), schedule("2027-01-04T09:00:00Z"));
  const two = await calendar.eventCreate(home, content("Two"), schedule("2027-01-04T10:00:00Z"));
  await calendar.eventCreate(home, content("Three"), schedule("2027-01-04T11:00:00Z"));
  await calendar.eventCreate(work, content("Four"), schedule("2027-01-04T12:00:00Z"));
  expect(calendar.eventUnverifiedRead()).toEqual([]);
  server.swapItemVersions(one, two);
  const range = { from: "2027-01-04T00:00:00Z", to: "2027-01-05T00:00:00Z" };
  expect((await calendar.eventList(range)).map((event) => event.content.title).sort()).toEqual(["Four", "Three"]);
  expect(calendar.eventUnverifiedRead()).toEqual([
    { id: one, folderId: home },
    { id: two, folderId: home },
  ]);
  // Read alone, it is refused as no event, like content of another shape.
  await expect(calendar.eventRead(one)).rejects.toThrow(TypeError);
  // The list read for one calendar only forgets the others' (they weren't read).
  await calendar.eventList({ ...range, folderIds: [work] });
  expect(calendar.eventUnverifiedRead()).toEqual([]);
});

test("a calendar's sharer whose account was deleted can't be named: the invitation stays without a sharer", async () => {
  const server = createTestFolderServer();
  const users = {
    owner: await server.addAccount("owner"),
    sharer: await server.addAccount("sharer"),
    guest: await server.addAccount("guest"),
  };
  const folders = (user: keyof typeof users) =>
    createFolderClient({
      address: "https://calendar.example",
      token: users[user].token,
      fetch: server.fetch,
      identity: users[user].identity,
    });
  const owner = createCalendarClient({ folderClient: folders("owner"), productId: "x" });
  const guest = createCalendarClient({ folderClient: folders("guest"), productId: "x" });
  const family = await owner.calendarCreate({ name: "Family", color: "#000", description: "" });
  const all = { write: true, delete: true, share: true };
  await folders("owner").memberAdd({ folderId: family, identifier: "sharer", permission: all });
  await folders("sharer").memberAccept({ folderId: family });
  await folders("sharer").memberAdd({ folderId: family, identifier: "guest", permission: all });
  server.deleteMember("sharer");
  const [pending] = await guest.calendarList();
  await expect(guest.calendarSharerRead(pending!)).rejects.toThrow(TypeError);
});
