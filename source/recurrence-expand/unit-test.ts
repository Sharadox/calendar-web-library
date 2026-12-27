import { expect, test } from "vitest";
import { expandRecurrence } from "@sharadox/calendar-web-library/recurrence-expand";
import { RecurrenceError } from "@sharadox/calendar-web-library/recurrence-error";
import { Temporal } from "@sharadox/calendar-web-library/temporal";
import type { EventSchedule } from "@sharadox/calendar-web-library/event-schedule/type";

const NEW_YORK = "America/New_York";

/** A schedule starting at a New York wall time (RFC 5545's examples are in America/New_York), an hour long. */
const newYork = (start: string, rule: string, extra: Partial<EventSchedule> = {}): EventSchedule => {
  const instant = Temporal.PlainDateTime.from(start).toZonedDateTime(NEW_YORK).toInstant();
  return {
    start: instant.toString(),
    end: instant.add({ hours: 1 }).toString(),
    timeZone: NEW_YORK,
    allDay: false,
    rule,
    exclusions: [],
    reminders: [],
    ...extra,
  };
};

/** The New York dates (yyyymmdd) of the occurrences between 1996 and 2030, or of the first `limit`. */
const dates = (schedule: EventSchedule, limit?: number) =>
  expandRecurrence(schedule, { from: "1996-01-01T00:00:00Z", to: "2030-01-01T00:00:00Z", limit }).map(({ start }) =>
    Temporal.Instant.from(start).toZonedDateTimeISO(NEW_YORK).toPlainDate().toString().replaceAll("-", ""),
  );

const days = (prefix: string, list: number[]) => list.map((day) => `${prefix}${String(day).padStart(2, "0")}`);

test("RFC 5545: daily for 10 occurrences, and every 10 days for 5", () => {
  expect(dates(newYork("1997-09-02T09:00", "FREQ=DAILY;COUNT=10"))).toEqual(
    days("199709", [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]),
  );
  expect(dates(newYork("1997-09-02T09:00", "FREQ=DAILY;INTERVAL=10;COUNT=5"))).toEqual([
    ...days("199709", [2, 12, 22]),
    ...days("199710", [2, 12]),
  ]);
});

test("RFC 5545: daily until December 24, 1997, keeping 9:00 in New York across the clocks going back", () => {
  const occurrences = expandRecurrence(newYork("1997-09-02T09:00", "FREQ=DAILY;UNTIL=19971224T000000Z"), {
    from: "1997-01-01T00:00:00Z",
    to: "1998-01-01T00:00:00Z",
  });
  expect(occurrences).toHaveLength(113);
  expect(occurrences[0]).toEqual({ start: "1997-09-02T13:00:00Z", end: "1997-09-02T14:00:00Z" });
  expect(occurrences.at(-1)).toEqual({ start: "1997-12-23T14:00:00Z", end: "1997-12-23T15:00:00Z" });
});

test("RFC 5545: every other day, forever, only within the range asked", () => {
  const occurrences = expandRecurrence(newYork("1997-09-02T09:00", "FREQ=DAILY;INTERVAL=2"), {
    from: "1997-09-05T00:00:00Z",
    to: "1997-09-12T00:00:00Z",
  });
  expect(occurrences.map(({ start }) => start.slice(0, 10))).toEqual(["1997-09-06", "1997-09-08", "1997-09-10"]);
});

test("RFC 5545: every day in January, for 3 years, yearly or daily", () => {
  const yearly = dates(
    newYork("1998-01-01T09:00", "FREQ=YEARLY;UNTIL=20000131T140000Z;BYMONTH=1;BYDAY=SU,MO,TU,WE,TH,FR,SA"),
  );
  const daily = dates(newYork("1998-01-01T09:00", "FREQ=DAILY;UNTIL=20000131T140000Z;BYMONTH=1"));
  expect(yearly).toHaveLength(93);
  expect(daily).toEqual(yearly);
  expect(yearly.slice(29, 33)).toEqual(["19980130", "19980131", "19990101", "19990102"]);
});

test("RFC 5545: weekly for 10, and weekly on Tuesday and Thursday for five weeks", () => {
  expect(dates(newYork("1997-09-02T09:00", "FREQ=WEEKLY;COUNT=10"))).toEqual([
    ...days("199709", [2, 9, 16, 23, 30]),
    ...days("199710", [7, 14, 21, 28]),
    "19971104",
  ]);
  expect(dates(newYork("1997-09-02T09:00", "FREQ=WEEKLY;COUNT=10;WKST=SU;BYDAY=TU,TH"))).toEqual([
    ...days("199709", [2, 4, 9, 11, 16, 18, 23, 25, 30]),
    "19971002",
  ]);
});

test("RFC 5545: every other week on Monday, Wednesday and Friday until December 24, 1997", () => {
  expect(
    dates(newYork("1997-09-01T09:00", "FREQ=WEEKLY;INTERVAL=2;UNTIL=19971224T000000Z;WKST=SU;BYDAY=MO,WE,FR")),
  ).toEqual([
    ...days("199709", [1, 3, 5, 15, 17, 19, 29]),
    ...days("199710", [1, 3, 13, 15, 17, 27, 29, 31]),
    ...days("199711", [10, 12, 14, 24, 26, 28]),
    ...days("199712", [8, 10, 12, 22]),
  ]);
});

test("RFC 5545: the week start changes what every other week means", () => {
  expect(dates(newYork("1997-08-05T09:00", "FREQ=WEEKLY;INTERVAL=2;COUNT=4;BYDAY=TU,SU;WKST=MO"))).toEqual(
    days("199708", [5, 10, 19, 24]),
  );
  expect(dates(newYork("1997-08-05T09:00", "FREQ=WEEKLY;INTERVAL=2;COUNT=4;BYDAY=TU,SU;WKST=SU"))).toEqual(
    days("199708", [5, 17, 19, 31]),
  );
});

test("RFC 5545: monthly on the first Friday, on the first and last Sunday, on the second-to-last Monday", () => {
  expect(dates(newYork("1997-09-05T09:00", "FREQ=MONTHLY;COUNT=10;BYDAY=1FR"))).toEqual([
    "19970905",
    "19971003",
    "19971107",
    "19971205",
    "19980102",
    "19980206",
    "19980306",
    "19980403",
    "19980501",
    "19980605",
  ]);
  expect(dates(newYork("1997-09-07T09:00", "FREQ=MONTHLY;INTERVAL=2;COUNT=10;BYDAY=1SU,-1SU"))).toEqual([
    "19970907",
    "19970928",
    "19971102",
    "19971130",
    "19980104",
    "19980125",
    "19980301",
    "19980329",
    "19980503",
    "19980531",
  ]);
  expect(dates(newYork("1997-09-22T09:00", "FREQ=MONTHLY;COUNT=6;BYDAY=-2MO"))).toEqual([
    "19970922",
    "19971020",
    "19971117",
    "19971222",
    "19980119",
    "19980216",
  ]);
});

test("RFC 5545: monthly by day of the month, negatives from its end, invalid dates skipped", () => {
  expect(dates(newYork("1997-09-28T09:00", "FREQ=MONTHLY;BYMONTHDAY=-3"), 6)).toEqual([
    "19970928",
    "19971029",
    "19971128",
    "19971229",
    "19980129",
    "19980226",
  ]);
  expect(dates(newYork("1997-09-02T09:00", "FREQ=MONTHLY;COUNT=10;BYMONTHDAY=2,15"))).toEqual([
    "19970902",
    "19970915",
    "19971002",
    "19971015",
    "19971102",
    "19971115",
    "19971202",
    "19971215",
    "19980102",
    "19980115",
  ]);
  expect(dates(newYork("1997-09-30T09:00", "FREQ=MONTHLY;COUNT=10;BYMONTHDAY=1,-1"))).toEqual([
    "19970930",
    "19971001",
    "19971031",
    "19971101",
    "19971130",
    "19971201",
    "19971231",
    "19980101",
    "19980131",
    "19980201",
  ]);
  expect(dates(newYork("1997-09-10T09:00", "FREQ=MONTHLY;INTERVAL=18;COUNT=10;BYMONTHDAY=10,11,12,13,14,15"))).toEqual([
    ...days("199709", [10, 11, 12, 13, 14, 15]),
    ...days("199903", [10, 11, 12, 13]),
  ]);
  expect(dates(newYork("2007-01-15T09:00", "FREQ=MONTHLY;BYMONTHDAY=15,30;COUNT=5"))).toEqual([
    "20070115",
    "20070130",
    "20070215",
    "20070315",
    "20070330",
  ]);
  expect(dates(newYork("2007-01-31T09:00", "FREQ=MONTHLY;COUNT=3"))).toEqual(["20070131", "20070331", "20070531"]);
});

test("RFC 5545: every Tuesday, every other month", () => {
  expect(dates(newYork("1997-09-02T09:00", "FREQ=MONTHLY;INTERVAL=2;BYDAY=TU"), 13)).toEqual([
    ...days("199709", [2, 9, 16, 23, 30]),
    ...days("199711", [4, 11, 18, 25]),
    ...days("199801", [6, 13, 20, 27]),
  ]);
});

test("RFC 5545: yearly in June and July, and every other year in January to March", () => {
  expect(dates(newYork("1997-06-10T09:00", "FREQ=YEARLY;COUNT=10;BYMONTH=6,7"))).toEqual(
    [1997, 1998, 1999, 2000, 2001].flatMap((year) => [`${year}0610`, `${year}0710`]),
  );
  expect(dates(newYork("1997-03-10T09:00", "FREQ=YEARLY;INTERVAL=2;COUNT=10;BYMONTH=1,2,3"))).toEqual([
    "19970310",
    ...[1999, 2001, 2003].flatMap((year) => [`${year}0110`, `${year}0210`, `${year}0310`]),
  ]);
});

test("RFC 5545: every Thursday in March, and every Thursday in June to August", () => {
  expect(dates(newYork("1997-03-13T09:00", "FREQ=YEARLY;BYMONTH=3;BYDAY=TH"), 11)).toEqual([
    ...days("199703", [13, 20, 27]),
    ...days("199803", [5, 12, 19, 26]),
    ...days("199903", [4, 11, 18, 25]),
  ]);
  expect(dates(newYork("1997-06-05T09:00", "FREQ=YEARLY;BYDAY=TH;BYMONTH=6,7,8"), 13)).toEqual([
    ...days("199706", [5, 12, 19, 26]),
    ...days("199707", [3, 10, 17, 24, 31]),
    ...days("199708", [7, 14, 21, 28]),
  ]);
});

test("RFC 5545: every Friday the 13th, its unsynchronized start excluded", () => {
  const schedule = newYork("1997-09-02T09:00", "FREQ=MONTHLY;BYDAY=FR;BYMONTHDAY=13");
  expect(dates({ ...schedule, exclusions: [schedule.start] }, 5)).toEqual([
    "19980213",
    "19980313",
    "19981113",
    "19990813",
    "20001013",
  ]);
});

test("RFC 5545: the first Saturday after the first Sunday, and election day every 4 years", () => {
  expect(dates(newYork("1997-09-13T09:00", "FREQ=MONTHLY;BYDAY=SA;BYMONTHDAY=7,8,9,10,11,12,13"), 10)).toEqual([
    "19970913",
    "19971011",
    "19971108",
    "19971213",
    "19980110",
    "19980207",
    "19980307",
    "19980411",
    "19980509",
    "19980613",
  ]);
  expect(
    dates(newYork("1996-11-05T09:00", "FREQ=YEARLY;INTERVAL=4;BYMONTH=11;BYDAY=TU;BYMONTHDAY=2,3,4,5,6,7,8"), 3),
  ).toEqual(["19961105", "20001107", "20041102"]);
});

test("RFC 5545: BYSETPOS picks within each period", () => {
  expect(dates(newYork("1997-09-04T09:00", "FREQ=MONTHLY;COUNT=3;BYDAY=TU,WE,TH;BYSETPOS=3"))).toEqual([
    "19970904",
    "19971007",
    "19971106",
  ]);
  expect(dates(newYork("1997-09-29T09:00", "FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-2"), 7)).toEqual([
    "19970929",
    "19971030",
    "19971127",
    "19971230",
    "19980129",
    "19980226",
    "19980330",
  ]);
});

test("yearly ordinals count within the year without BYMONTH, and February 29 waits for leap years", () => {
  expect(dates(newYork("1997-05-19T09:00", "FREQ=YEARLY;BYDAY=20MO"), 3)).toEqual(["19970519", "19980518", "19990517"]);
  expect(dates(newYork("1997-12-29T09:00", "FREQ=YEARLY;BYDAY=-1MO"), 2)).toEqual(["19971229", "19981228"]);
  expect(dates(newYork("1996-02-29T09:00", "FREQ=YEARLY"), 3)).toEqual(["19960229", "20000229", "20040229"]);
  expect(dates(newYork("1997-01-05T09:00", "FREQ=YEARLY;BYMONTHDAY=5,-1"), 3)).toEqual([
    "19970105",
    "19970131",
    "19970205",
  ]);
  expect(dates(newYork("1997-01-01T09:00", "FREQ=YEARLY;BYMONTHDAY=1;BYDAY=1WE"), 2)).toEqual(["19970101", "20030101"]);
  expect(dates(newYork("1997-01-01T09:00", "FREQ=YEARLY;BYMONTH=1;BYMONTHDAY=1;BYDAY=1WE"), 2)).toEqual([
    "19970101",
    "20030101",
  ]);
  expect(dates(newYork("1997-01-15T09:00", "FREQ=DAILY;BYMONTHDAY=15;BYDAY=WE"), 2)).toEqual(["19970115", "19971015"]);
});

test("keeps the wall time across the clocks changing in the event's own zone, a skipped time moved forward", () => {
  const lisbon = (start: string, end: string): EventSchedule => ({
    start,
    end,
    timeZone: "Europe/Lisbon",
    allDay: false,
    rule: "FREQ=DAILY;COUNT=3",
    exclusions: [],
    reminders: [],
  });
  expect(
    expandRecurrence(lisbon("2027-03-27T09:00:00Z", "2027-03-27T10:00:00Z"), {}).map(({ start }) => start),
  ).toEqual(["2027-03-27T09:00:00Z", "2027-03-28T08:00:00Z", "2027-03-29T08:00:00Z"]);
  // 01:30 doesn't exist in Lisbon on March 28, 2027: it is read as 02:30 summer time.
  expect(
    expandRecurrence(lisbon("2027-03-27T01:30:00Z", "2027-03-27T02:00:00Z"), {}).map(({ start }) => start),
  ).toEqual(["2027-03-27T01:30:00Z", "2027-03-28T01:30:00Z", "2027-03-29T00:30:00Z"]);
});

test("all-day events repeat in dates, their length kept, exclusions and UNTIL as dates", () => {
  const birthday: EventSchedule = {
    start: "2027-04-25",
    end: "2027-04-27",
    timeZone: "Europe/Lisbon",
    allDay: true,
    rule: "FREQ=YEARLY;UNTIL=20300425",
    exclusions: ["2028-04-25"],
    reminders: [],
  };
  expect(expandRecurrence(birthday, {})).toEqual([
    { start: "2027-04-25", end: "2027-04-27" },
    { start: "2029-04-25", end: "2029-04-27" },
    { start: "2030-04-25", end: "2030-04-27" },
  ]);
  expect(expandRecurrence(birthday, { from: "2029-04-26", to: "2029-05-01" })).toEqual([
    { start: "2029-04-25", end: "2029-04-27" },
  ]);
  expect(expandRecurrence({ ...birthday, rule: "FREQ=DAILY;UNTIL=20270427T120000Z" }, {})).toHaveLength(3);
});

test("UNTIL as a floating time or a date bounds a timed event in its own zone", () => {
  const schedule = newYork("2027-01-01T09:00", "FREQ=DAILY;UNTIL=20270103T090000");
  expect(dates(schedule)).toEqual(["20270101", "20270102", "20270103"]);
  expect(dates({ ...schedule, rule: "FREQ=DAILY;UNTIL=20270102" })).toEqual(["20270101", "20270102"]);
});

test("an event without a rule happens once, if it touches the range; an instant event counts at its start", () => {
  const once = { ...newYork("2027-01-04T09:00", "FREQ=DAILY"), rule: null };
  expect(expandRecurrence(once, {})).toEqual([{ start: once.start, end: once.end }]);
  expect(expandRecurrence(once, { from: once.end })).toEqual([]);
  expect(expandRecurrence(once, { to: once.start })).toEqual([]);
  const instant = { ...once, end: once.start };
  expect(expandRecurrence(instant, { from: once.start, to: once.end })).toHaveLength(1);
  expect(expandRecurrence({ ...once, exclusions: [once.start] }, {})).toEqual([]);
});

test("stops at its limit, and at the end of what a rule can reach", () => {
  const forever = newYork("2027-01-01T09:00", "FREQ=DAILY");
  expect(expandRecurrence(forever, { limit: 4 })).toHaveLength(4);
  expect(expandRecurrence(forever, { from: "9999-12-30T00:00:00Z" }).map(({ start }) => start)).toEqual([
    "9999-12-30T14:00:00Z",
    "9999-12-31T14:00:00Z",
  ]);
  expect(expandRecurrence(newYork("2027-01-01T09:00", "FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=30"), { limit: 3 })).toEqual([
    { start: forever.start, end: forever.end },
  ]);
});

test("refuses a rule it can't expand", () => {
  expect(() => expandRecurrence(newYork("2027-01-01T09:00", "FREQ=HOURLY"), {})).toThrow(RecurrenceError);
});

test("jumps ahead to a far range without walking every period, whatever the frequency", () => {
  const far = { from: "2100-01-01T00:00:00Z", to: "2100-02-01T00:00:00Z" };
  const starts = (rule: string) =>
    expandRecurrence(newYork("2027-01-01T09:00", rule), far).map(({ start }) => start.slice(0, 10));
  expect(starts("FREQ=WEEKLY;BYDAY=FR;BYMONTH=1")).toEqual([
    "2100-01-01",
    "2100-01-08",
    "2100-01-15",
    "2100-01-22",
    "2100-01-29",
  ]);
  expect(starts("FREQ=MONTHLY;INTERVAL=2;BYMONTHDAY=1")).toEqual(["2100-01-01"]);
  expect(starts("FREQ=YEARLY;INTERVAL=3")).toEqual([]);
  expect(starts("FREQ=YEARLY")).toEqual(["2100-01-01"]);
});

test("an ordinal a month doesn't have gives nothing that month, and BYMONTH limits a monthly rule", () => {
  expect(dates(newYork("2027-01-04T09:00", "FREQ=MONTHLY;BYDAY=5MO;BYMONTH=1,2,3"), 3)).toEqual([
    "20270104",
    "20270329",
    "20280131",
  ]);
});
