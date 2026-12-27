import { expect, test } from "vitest";
import { parseRecurrence } from "@sharadox/calendar-web-library/recurrence-parse";
import { RecurrenceError } from "@sharadox/calendar-web-library/recurrence-error";

test("reads every supported part of a rule, in any case and order", () => {
  expect(
    parseRecurrence(
      "freq=monthly;interval=2;count=10;byday=2MO,-1FR,TU;bymonthday=1,-1;bymonth=1,12;bysetpos=-1;wkst=SU",
    ),
  ).toEqual({
    frequency: "monthly",
    interval: 2,
    count: 10,
    until: null,
    byDay: [
      { weekday: "MO", ordinal: 2 },
      { weekday: "FR", ordinal: -1 },
      { weekday: "TU", ordinal: null },
    ],
    byMonthDay: [1, -1],
    byMonth: [1, 12],
    bySetPosition: [-1],
    weekStart: "SU",
  });
});

test("gives a rule's defaults and reads UNTIL as a UTC instant, a floating time or a date", () => {
  expect(parseRecurrence("FREQ=DAILY")).toEqual({
    frequency: "daily",
    interval: 1,
    count: null,
    until: null,
    byDay: [],
    byMonthDay: [],
    byMonth: [],
    bySetPosition: [],
    weekStart: "MO",
  });
  expect(parseRecurrence("FREQ=WEEKLY;UNTIL=19971224T000000Z").until).toEqual({
    kind: "instant",
    value: "1997-12-24T00:00:00Z",
  });
  expect(parseRecurrence("FREQ=WEEKLY;UNTIL=19971224T093000").until).toEqual({
    kind: "floating",
    value: "1997-12-24T09:30:00",
  });
  expect(parseRecurrence("FREQ=YEARLY;UNTIL=20271231").until).toEqual({ kind: "date", value: "2027-12-31" });
  expect(parseRecurrence("FREQ=YEARLY;BYDAY=20MO").byDay).toEqual([{ weekday: "MO", ordinal: 20 }]);
  expect(parseRecurrence("FREQ=YEARLY;BYDAY=+1SU").byDay).toEqual([{ weekday: "SU", ordinal: 1 }]);
});

test("refuses what it doesn't support, with the reason", () => {
  const refused = (rule: string, message: RegExp) => {
    expect(() => parseRecurrence(rule)).toThrow(RecurrenceError);
    expect(() => parseRecurrence(rule)).toThrow(message);
  };
  refused("FREQ=HOURLY", /HOURLY isn't supported/);
  refused("FREQ=MINUTELY", /MINUTELY isn't supported/);
  refused("FREQ=FORTNIGHTLY", /FORTNIGHTLY isn't a frequency/);
  refused("FREQ=YEARLY;BYWEEKNO=20", /BYWEEKNO isn't supported/);
  refused("FREQ=YEARLY;BYYEARDAY=1", /BYYEARDAY isn't supported/);
  refused("FREQ=DAILY;BYHOUR=9", /BYHOUR isn't supported/);
  refused("FREQ=DAILY;X-NAME=1", /X-NAME isn't a part of a rule/);
  refused("INTERVAL=2", /needs a FREQ/);
  refused("", /needs a FREQ/);
  refused("FREQ=DAILY;FREQ=WEEKLY", /FREQ is given twice/);
  refused("FREQ=DAILY;COUNT", /COUNT has no value/);
  refused("FREQ=DAILY;COUNT=3;UNTIL=20270101", /COUNT and UNTIL/);
  refused("FREQ=DAILY;COUNT=0", /COUNT/);
  refused("FREQ=DAILY;COUNT=10001", /COUNT/);
  refused("FREQ=DAILY;INTERVAL=0", /INTERVAL/);
  refused("FREQ=DAILY;INTERVAL=1.5", /INTERVAL/);
  refused("FREQ=DAILY;UNTIL=2027-01-01", /UNTIL/);
  refused("FREQ=DAILY;UNTIL=20270231", /UNTIL/);
  refused("FREQ=DAILY;UNTIL=20270101T250000Z", /UNTIL/);
  refused("FREQ=DAILY;UNTIL=20270101T235960Z", /UNTIL/);
  refused("FREQ=WEEKLY;BYDAY=XX", /BYDAY/);
  refused("FREQ=MONTHLY;BYDAY=0MO", /BYDAY/);
  refused("FREQ=MONTHLY;BYDAY=6MO", /BYDAY/);
  refused("FREQ=YEARLY;BYDAY=54MO", /BYDAY/);
  refused("FREQ=WEEKLY;BYDAY=1MO", /ordinal.*MONTHLY or YEARLY/);
  refused("FREQ=DAILY;BYDAY=-1FR", /ordinal.*MONTHLY or YEARLY/);
  refused("FREQ=MONTHLY;BYMONTHDAY=0", /BYMONTHDAY/);
  refused("FREQ=MONTHLY;BYMONTHDAY=32", /BYMONTHDAY/);
  refused("FREQ=WEEKLY;BYMONTHDAY=1", /BYMONTHDAY.*WEEKLY/);
  refused("FREQ=YEARLY;BYMONTH=13", /BYMONTH/);
  refused("FREQ=YEARLY;BYMONTH=", /BYMONTH/);
  refused("FREQ=MONTHLY;BYSETPOS=0;BYDAY=MO", /BYSETPOS/);
  refused("FREQ=MONTHLY;BYSETPOS=1", /BYSETPOS needs/);
  refused("FREQ=WEEKLY;WKST=XX", /WKST/);
  refused("RRULE:FREQ=DAILY", /RRULE: prefix/);
});
