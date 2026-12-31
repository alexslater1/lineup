import { describe, expect, it } from "vitest";
import { billing, groupByYear, type DiaryGig } from "./diary.ts";

function gig(change: Partial<DiaryGig>): DiaryGig {
  return {
    id: 1,
    night: "2025-06-14",
    venue: "The Old Granary",
    city: "Leeds",
    title: null,
    rating: null,
    setlistUrl: null,
    artists: [
      { id: 1, name: "Mara Quill" },
      { id: 2, name: "Nettle" },
    ],
    ...change,
  };
}

describe("groupByYear", () => {
  it("splits gigs at the new year and keeps their order", () => {
    const gigs = [
      gig({ id: 4, night: "2026-01-01" }),
      gig({ id: 3, night: "2025-12-31" }),
      gig({ id: 2, night: "2025-02-01" }),
      gig({ id: 1, night: "2023-07-08" }),
    ];
    expect(
      groupByYear(gigs).map(({ year, gigs }) => [
        year,
        gigs.map(({ id }) => id),
      ]),
    ).toEqual([
      ["2026", [4]],
      ["2025", [3, 2]],
      ["2023", [1]],
    ]);
  });
});

describe("billing", () => {
  it("puts the headliner first and the support after", () => {
    expect(billing(gig({}))).toEqual({
      name: "Mara Quill",
      others: ["Nettle"],
    });
  });

  it("uses a festival's name and lists everyone", () => {
    expect(billing(gig({ title: "Saltmarsh Weekender" }))).toEqual({
      name: "Saltmarsh Weekender",
      others: ["Mara Quill", "Nettle"],
    });
  });

  it("falls back to the venue when nobody is on the bill", () => {
    expect(billing(gig({ artists: [] }))).toEqual({
      name: "The Old Granary",
      others: [],
    });
  });
});
