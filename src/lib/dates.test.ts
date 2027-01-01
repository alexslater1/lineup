import { describe, expect, it } from "vitest";
import {
  addDays,
  londonMoment,
  londonTime,
  monthName,
  monthStarts,
  nightOf,
  shortDate,
  tonight,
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

describe("monthStarts", () => {
  it("finds the first day given in each month", () => {
    const days = ["2027-01-30", "2027-01-31", "2027-03-02", "2027-03-05"];
    expect(monthStarts(days)).toEqual(["2027-01-30", "2027-03-02"]);
  });

  it("tells the same month in two years apart", () => {
    const days = ["2027-01-30", "2028-01-02"];
    expect(monthStarts(days)).toEqual(days);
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

describe("monthName", () => {
  it("gives the year where a new one starts", () => {
    expect(monthName("2027-12-05")).toBe("Dec");
    expect(monthName("2028-01-05")).toBe("Jan 2028");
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
