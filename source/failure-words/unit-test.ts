import { expect, test } from "vitest";
import { FolderApiError } from "@sharadox/end-to-end-encryption-web-library/folder-api-error";
import { CALENDAR_WORDS } from "@sharadox/calendar-web-library/calendar-words";
import { failureWords } from "@sharadox/calendar-web-library/failure-words";

/** A refusal as end-to-end-encryption-web-library 0.4's folder client throws it (403 `forbidden`, its `refusal`). */
const refused = (refusal: string) => Object.assign(new FolderApiError(403, "forbidden"), { refusal });

test("the account system's four refusals each get their own words, in English and Portuguese", () => {
  expect(failureWords(refused("prohibition"))).toEqual({
    en: "Your account is banned, so it can only read.",
    pt: "A sua conta está banida, por isso só pode ler.",
  });
  expect(failureWords(refused("authorization"))).toEqual({
    en: "This Access isn't allowed to do that.",
    pt: "Este Acesso não tem permissão para fazer isso.",
  });
  expect(failureWords(refused("authentication"))).toEqual({
    en: "Sign in again to confirm it's you.",
    pt: "Inicie sessão novamente para confirmar que é você.",
  });
  expect(failureWords(refused("closed"))).toEqual({
    en: "Calendar isn't open to this account yet.",
    pt: "O Calendário ainda não está aberto a esta conta.",
  });
  expect(new Set(Object.values(CALENDAR_WORDS.common.refused).map(({ en }) => en)).size).toBe(4);
});

test("anything else keeps the generic words: no refusal, an unknown one, another error, nothing thrown", () => {
  for (const error of [
    new FolderApiError(403, "forbidden"),
    refused("something-new"),
    refused("toString"),
    new FolderApiError(409, "conflict"),
    new Error("offline"),
    "text",
    null,
    undefined,
  ])
    expect(failureWords(error)).toBe(CALENDAR_WORDS.common.failed);
});

test("a write refused while the folder waits for its new key says so: renew it (a member who shares) or wait for it", () => {
  const pending = (rotation: unknown) => Object.assign(new FolderApiError(409, "conflict"), { rotation });
  expect(failureWords(pending("renew"))).toBe(CALENDAR_WORDS.rotation.refused.renew);
  expect(failureWords(pending("wait"))).toBe(CALENDAR_WORDS.rotation.refused.wait);
  // Anything else marked stays generic: another value, or another status.
  expect(failureWords(pending(true))).toBe(CALENDAR_WORDS.common.failed);
  expect(failureWords(Object.assign(new FolderApiError(403, "forbidden"), { rotation: "wait" }))).toBe(
    CALENDAR_WORDS.common.failed,
  );
});
