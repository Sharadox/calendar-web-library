import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { EventUnverifiedNotice } from "@sharadox/calendar-web-library/event-unverified-notice";

afterEach(cleanup);

test("says how many of a calendar's events can't be verified, never what they are, in English", () => {
  render(<EventUnverifiedNotice locale="en" calendar={{ name: "Family", color: "#2e7d32" }} count={1} />);
  expect(screen.getByRole("heading", { name: "1 Event Can't Be Verified" })).toBeTruthy();
  expect(
    screen.getByText(
      "It was changed, or signed by someone who isn't a member, so it isn't shown. Everything else in this calendar is.",
    ),
  ).toBeTruthy();
  expect(screen.getByText("Family")).toBeTruthy();
});

test("and in Portuguese, for several", () => {
  render(
    <EventUnverifiedNotice locale="pt" calendar={{ name: "Família", color: "#2e7d32" }} count={3} className="x" />,
  );
  expect(screen.getByRole("heading", { name: "3 Eventos Não Podem Ser Verificados" })).toBeTruthy();
  expect(
    screen.getByText(
      "Foram alterados, ou assinados por alguém que não é membro, por isso não são mostrados. Tudo o resto deste calendário é.",
    ),
  ).toBeTruthy();
});
