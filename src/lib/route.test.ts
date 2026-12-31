import { describe, expect, it } from "vitest";
import {
  addHash,
  gigHash,
  isDiary,
  parseAdding,
  parseGig,
  parsePastGig,
  parsePending,
  parseWeek,
  pastGigHash,
  pendingHash,
  weekHash,
} from "./route.ts";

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

describe("parsePending", () => {
  it("knows the pending gigs' link, which keeps its week", () => {
    const hash = pendingHash("2027-03-01");
    expect(parsePending(hash)).toBe(true);
    expect(parseWeek(hash)).toBe("2027-03-01");
    expect(parseGig(hash)).toBeNull();
  });

  it("isn't mistaken for a week or a gig", () => {
    expect(parsePending(weekHash("2027-03-01"))).toBe(false);
    expect(parsePending(gigHash({ id: 42, night: "2027-03-04" }))).toBe(false);
  });
});

describe("parseAdding", () => {
  it("knows the link for adding a gig, which keeps its week", () => {
    const hash = addHash("2027-03-01");
    expect(parseAdding(hash)).toBe(true);
    expect(parseWeek(hash)).toBe("2027-03-01");
    expect(parsePending(hash)).toBe(false);
  });

  it("isn't mistaken for a week or the pending gigs", () => {
    expect(parseAdding(weekHash("2027-03-01"))).toBe(false);
    expect(parseAdding(pendingHash("2027-03-01"))).toBe(false);
  });
});

describe("isDiary", () => {
  it.each(["#/diary", "#/diary/add", pastGigHash(42)])(
    "shows the diary for %j",
    (hash) => {
      expect(isDiary(hash)).toBe(true);
    },
  );

  it.each(["", "#/diaryx", weekHash("2027-03-01")])(
    "doesn't show it for %j",
    (hash) => {
      expect(isDiary(hash)).toBe(false);
    },
  );
});

describe("parsePastGig", () => {
  it("gets back a past gig from its link", () => {
    expect(parsePastGig(pastGigHash(42))).toBe(42);
  });

  it("isn't mistaken for a gig in the calendar", () => {
    expect(parseGig(pastGigHash(42))).toBeNull();
    expect(parsePastGig(gigHash({ id: 42, night: "2027-03-04" }))).toBeNull();
    expect(parsePastGig("#/diary/add")).toBeNull();
  });
});
