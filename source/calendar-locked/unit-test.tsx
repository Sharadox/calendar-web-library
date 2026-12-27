import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { CalendarLocked } from "@sharadox/calendar-web-library/calendar-locked";

afterEach(cleanup);

test("says the data is locked and offers the two ways to open it", () => {
  const onPasskeyUnlock = vi.fn();
  const onRecoveryPhraseUse = vi.fn();
  render(<CalendarLocked locale="en" onPasskeyUnlock={onPasskeyUnlock} onRecoveryPhraseUse={onRecoveryPhraseUse} />);
  expect(screen.getByRole("heading", { name: "Your Data Is Locked" })).toBeTruthy();
  expect(screen.getByText(/end-to-end encrypted/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Unlock With a Passkey" }));
  expect(onPasskeyUnlock).toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Use Your Recovery Phrase" }));
  expect(onRecoveryPhraseUse).toHaveBeenCalled();
});

test("without a passkey only the phrase is offered; a running unlock shows its spinner", () => {
  render(<CalendarLocked locale="pt" onRecoveryPhraseUse={vi.fn()} pending="recovery-phrase" />);
  expect(screen.getByRole("heading", { name: "Os Seus Dados Estão Bloqueados" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Desbloquear com uma Chave de Acesso" })).toBeNull();
  expect(screen.getByRole("button", { name: "Usar a Frase de Recuperação" }).getAttribute("aria-busy")).toBe("true");
});
