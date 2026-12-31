import { describe, expect, it } from "vitest";
import { addDays, londonTime, nightOf } from "./dates.ts";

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
