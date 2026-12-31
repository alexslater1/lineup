import { describe, expect, it } from "vitest";
import {
  addDays,
  londonMoment,
  londonTime,
  mondayOf,
  nightOf,
  shortDate,
  tonight,
  weekText,
} from "./dates.ts";

describe("addDays", () => {
  it("crosses months and years", () => {
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
  });
});

describe("nightOf", () => {
  it("counts the small hours as the evening before", () => {
    expect(nightOf("2027-01-01", "00:30")).toBe("2026-12-31");
    expect(nightOf("2027-01-01", "05:59:00")).toBe("2026-12-31");
  });

  it("starts a new night at 6am", () => {
    expect(nightOf("2027-01-01", "06:00:00")).toBe("2027-01-01");
    expect(nightOf("2027-01-01", "19:30:00")).toBe("2027-01-01");
  });
});

describe("londonTime", () => {
  it("follows the clocks changing", () => {
    expect(londonTime(new Date("2027-03-05T19:00:00Z"))).toEqual({
      day: "2027-03-05",
      time: "19:00",
    });
    expect(londonTime(new Date("2027-07-09T23:30:00Z"))).toEqual({
      day: "2027-07-10",
      time: "00:30",
    });
  });
});

describe("mondayOf", () => {
  it("starts the week on Monday", () => {
    expect(mondayOf("2027-03-01")).toBe("2027-03-01");
    expect(mondayOf("2027-03-07")).toBe("2027-03-01");
    expect(mondayOf("2027-01-02")).toBe("2026-12-28");
  });
});

describe("tonight", () => {
  it("moves on at 6am in London, not midnight", () => {
    expect(tonight(new Date("2027-07-05T04:30:00Z"))).toBe("2027-07-04");
    expect(tonight(new Date("2027-07-05T05:00:00Z"))).toBe("2027-07-05");
  });
});

describe("shortDate", () => {
  it("names the weekday", () => {
    expect(shortDate("2027-03-05")).toBe("Fri 5 Mar");
  });
});

describe("weekText", () => {
  it("only repeats the month and year when they change", () => {
    expect(weekText("2027-03-01")).toBe("1 to 7 March 2027");
    expect(weekText("2027-03-29")).toBe("29 March to 4 April 2027");
    expect(weekText("2026-12-28")).toBe("28 December 2026 to 3 January 2027");
  });
});

describe("londonMoment", () => {
  it("allows for summer time", () => {
    expect(londonMoment("2027-03-05", "19:30")).toBe(
      "2027-03-05T19:30:00.000Z",
    );
    expect(londonMoment("2027-07-10", "00:30")).toBe(
      "2027-07-09T23:30:00.000Z",
    );
  });
});
