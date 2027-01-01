import { describe, expect, it } from "vitest";
import {
  CALENDAR_HASH,
  gigHash,
  isDiary,
  parseGig,
  parsePastGig,
  pastGigHash,
} from "./route.ts";

describe("parseGig", () => {
  it("gets back a gig from its link", () => {
    expect(parseGig(gigHash(42))).toBe(42);
  });

  it.each(["", CALENDAR_HASH, "#/gig/", "#/gig/x", "#/add"])(
    "finds no gig in %j",
    (hash) => {
      expect(parseGig(hash)).toBeNull();
    },
  );
});

describe("isDiary", () => {
  it.each(["#/diary", "#/diary/add", pastGigHash(42)])(
    "shows the diary for %j",
    (hash) => {
      expect(isDiary(hash)).toBe(true);
    },
  );

  it.each(["", "#/diaryx", CALENDAR_HASH])("doesn't show it for %j", (hash) => {
    expect(isDiary(hash)).toBe(false);
  });
});

describe("parsePastGig", () => {
  it("gets back a past gig from its link", () => {
    expect(parsePastGig(pastGigHash(42))).toBe(42);
  });

  it("isn't mistaken for a gig in the calendar", () => {
    expect(parseGig(pastGigHash(42))).toBeNull();
    expect(parsePastGig(gigHash(42))).toBeNull();
    expect(parsePastGig("#/diary/add")).toBeNull();
  });
});
