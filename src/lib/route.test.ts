import { describe, expect, it } from "vitest";
import { gigHash, parseGig, parseWeek, weekHash } from "./route.ts";

describe("parseWeek", () => {
  it("gets back a week from its link", () => {
    expect(parseWeek(weekHash("2027-03-01"))).toBe("2027-03-01");
  });

  it("shows the whole week for a day in the middle of it", () => {
    expect(parseWeek("#/week/2027-03-04")).toBe("2027-03-01");
  });

  it.each(["", "#", "#/week/", "#/week/2027-13-01", "#/week/soon"])(
    "finds no week in %j",
    (hash) => {
      expect(parseWeek(hash)).toBeNull();
    },
  );
});

describe("parseGig", () => {
  it("gets back a gig and its week from its link", () => {
    const hash = gigHash({ id: 42, night: "2027-03-04" });
    expect(parseGig(hash)).toBe(42);
    expect(parseWeek(hash)).toBe("2027-03-01");
  });

  it.each(["", "#/week/2027-03-01", "#/week/2027-03-01/gig/", "#/gig/x"])(
    "finds no gig in %j",
    (hash) => {
      expect(parseGig(hash)).toBeNull();
    },
  );
});
