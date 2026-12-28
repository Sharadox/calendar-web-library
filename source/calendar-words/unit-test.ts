import { expect, test } from "vitest";
import { CALENDAR_WORDS, intlLocale, say } from "@sharadox/calendar-web-library/calendar-words";

/** Every leaf of the words: a text in each language, or a function of a count. */
function leaves(node: object, path: string[] = []): { path: string; value: unknown }[] {
  return Object.entries(node).flatMap(([key, value]) =>
    typeof value === "object" && value !== null && !("en" in value)
      ? leaves(value as object, [...path, key])
      : [{ path: [...path, key].join("."), value }],
  );
}

test("every word has its English and its Portuguese, never empty", () => {
  const all = leaves(CALENDAR_WORDS);
  expect(all.length).toBeGreaterThan(50);
  for (const { path, value } of all) {
    const text = value as Record<string, unknown>;
    for (const locale of ["en", "pt"]) {
      const word = text[locale];
      // A count reads both as one and as many.
      const shown =
        typeof word === "function" ? [1, 2].map((count) => (word as (count: number) => string)(count)) : [word];
      for (const text of shown) {
        expect(typeof text, `${path}.${locale}`).toBe("string");
        expect((text as string).length, `${path}.${locale}`).toBeGreaterThan(0);
      }
    }
  }
});

test("say picks the reader's language, and counts fill in", () => {
  expect(say(CALENDAR_WORDS.toolbar.today, "en")).toBe("Today");
  expect(say(CALENDAR_WORDS.toolbar.today, "pt")).toBe("Hoje");
  expect(CALENDAR_WORDS.month.more.en(3)).toBe("+3 More");
  expect(CALENDAR_WORDS.month.more.pt(3)).toBe("Mais 3");
});

test("intlLocale names the language for dates and times", () => {
  expect(intlLocale("en")).toBe("en-US");
  expect(intlLocale("pt")).toBe("pt-PT");
});

test("names the reminders' three channels, each with a sentence saying what it is", () => {
  const words = CALENDAR_WORDS.reminderChannel;
  expect([words.contact.en, words.application.en, words.device.en]).toEqual([
    "Contact Communication",
    "Application Communication",
    "Device Notification",
  ]);
  for (const [title, description] of [
    ["title", "description"],
    ["defaultTitle", "defaultDescription"],
    ["devicesTitle", "devicesDescription"],
    ["contact", "contactDescription"],
    ["application", "applicationDescription"],
    ["device", "deviceDescription"],
  ])
    expect(description! in words, title).toBe(true);
});

test("names a folder's key rotation: the sharer's notice and Renew Key, the waiting member's notice, and the refusals", () => {
  const words = CALENDAR_WORDS.rotation;
  expect(words.renewTitle).toEqual({ en: "Someone Left This Folder", pt: "Alguém Saiu Desta Pasta" });
  expect(words.renewDescription).toEqual({
    en: "Give it a new key so they can't read anything added next.",
    pt: "Dê-lhe uma nova chave para que não leia nada do que for adicionado a seguir.",
  });
  expect(words.renew).toEqual({ en: "Renew Key", pt: "Renovar Chave" });
  expect(words.waitingTitle).toEqual({ en: "Waiting for a New Key", pt: "À Espera de uma Nova Chave" });
  expect(words.waitingDescription).toEqual({
    en: "Someone left this folder. You can read it, and you can add to it again once a member who shares it renews its key.",
    pt: "Alguém saiu desta pasta. Pode lê-la, e poderá voltar a adicionar quando um membro que a partilha renovar a sua chave.",
  });
  expect(say(words.renewed, "en")).toBe("Key renewed.");
  expect(say(words.refused.renew, "en")).toMatch(/renew its key/);
  expect(say(words.refused.wait, "pt")).toMatch(/renovar a sua chave/);
});
