import { describe, expect, it } from "vitest";
import type { DiaryGig } from "./diary.ts";
import {
  artistTallies,
  gigsPerYear,
  topRated,
  topTallies,
  venueTallies,
  type Tally,
} from "./stats.ts";

const MARA = { id: 1, name: "Mara Quill", seen: true };
const NETTLE = { id: 2, name: "Nettle", seen: true };
const PINES = { id: 3, name: "Hollow Pines", seen: true };

function gig(change: Partial<DiaryGig>): DiaryGig {
  return {
    id: 1,
    sourceId: "made-up:1",
    night: "2025-06-14",
    venue: "The Old Granary",
    city: "Leeds",
    title: null,
    rating: null,
    setlistUrl: null,
    artists: [MARA],
    ...change,
  };
}

describe("artistTallies", () => {
  it("counts headliners, support slots and festivals alike", () => {
    const gigs = [
      gig({ title: "Saltmarsh Weekender", artists: [PINES, MARA, NETTLE] }),
      gig({ artists: [MARA, NETTLE] }),
      gig({ artists: [NETTLE] }),
    ];
    expect(artistTallies(gigs)).toEqual([
      { name: "Nettle", city: null, gigs: 3 },
      { name: "Mara Quill", city: null, gigs: 2 },
      { name: "Hollow Pines", city: null, gigs: 1 },
    ]);
  });

  it("leaves out anyone who was missed", () => {
    const gigs = [
      gig({ artists: [MARA, { ...NETTLE, seen: false }] }),
      gig({ artists: [{ ...MARA, seen: false }] }),
    ];
    expect(artistTallies(gigs)).toEqual([
      { name: "Mara Quill", city: null, gigs: 1 },
    ]);
  });

  it("puts artists seen equally often in alphabetical order", () => {
    const names = artistTallies([gig({ artists: [NETTLE, PINES, MARA] })]).map(
      ({ name }) => name,
    );
    expect(names).toEqual(["Hollow Pines", "Mara Quill", "Nettle"]);
  });
});

describe("venueTallies", () => {
  it("counts a gig once, however many artists played", () => {
    expect(venueTallies([gig({ artists: [MARA, NETTLE, PINES] })])).toEqual([
      { name: "The Old Granary", city: "Leeds", gigs: 1 },
    ]);
  });

  it("counts two gigs on one date", () => {
    expect(venueTallies([gig({ id: 2 }), gig({ id: 1 })])[0].gigs).toBe(2);
  });

  it("shows the latest spelling of a venue spelled two ways", () => {
    const gigs = [
      gig({ venue: "Old Granary", city: "leeds" }),
      gig({ venue: "The Old Granary", city: "Leeds" }),
    ];
    expect(venueTallies(gigs)).toEqual([
      { name: "Old Granary", city: "leeds", gigs: 2 },
    ]);
  });

  it("keeps venues with one name in different cities apart", () => {
    const gigs = [gig({ city: "York" }), gig({}), gig({})];
    expect(venueTallies(gigs)).toEqual([
      { name: "The Old Granary", city: "Leeds", gigs: 2 },
      { name: "The Old Granary", city: "York", gigs: 1 },
    ]);
  });

  it("adds a gig with no city to the only venue of that name", () => {
    expect(venueTallies([gig({ city: null }), gig({})])).toEqual([
      { name: "The Old Granary", city: "Leeds", gigs: 2 },
    ]);
  });

  it("doesn't guess the city when there are several", () => {
    const gigs = [gig({ city: null }), gig({ city: "York" }), gig({})];
    expect(venueTallies(gigs)).toHaveLength(3);
  });

  it("counts a venue that never has a city", () => {
    expect(venueTallies([gig({ city: null }), gig({ city: null })])).toEqual([
      { name: "The Old Granary", city: null, gigs: 2 },
    ]);
  });
});

describe("topTallies", () => {
  /** One tally for each count given. */
  const tallies = (...counts: number[]): Tally[] =>
    counts.map((gigs, i) => ({ name: `Artist ${i}`, city: null, gigs }));
  const nine = [9, 9, 8, 8, 7, 7, 6, 6, 5];

  it("stops at ten and says how many are left", () => {
    const { top, more } = topTallies(tallies(...nine, 4, 3, 3, 2));
    expect(top).toHaveLength(10);
    expect(more).toBe(3);
  });

  it("includes a few that tie with the tenth", () => {
    const { top, more } = topTallies(tallies(...nine, 4, 4, 4, 2));
    expect(top).toHaveLength(12);
    expect(more).toBe(1);
  });

  it("stops at ten when many tie with the tenth", () => {
    const { top, more } = topTallies(
      tallies(...nine, ...Array<number>(20).fill(2)),
    );
    expect(top).toHaveLength(10);
    expect(more).toBe(19);
  });

  it("shows a short list whole, and copes with an empty one", () => {
    expect(topTallies(tallies(2, 1))).toMatchObject({ more: 0 });
    expect(topTallies([])).toEqual({ top: [], more: 0 });
  });
});

describe("topRated", () => {
  /** The IDs of the top gigs, given ratings with the latest gig first. */
  const topIds = (...ratings: (number | null)[]) =>
    topRated(ratings.map((rating, id) => gig({ id, rating }))).map(
      ({ id }) => id,
    );

  it("puts the highest first, and the latest first where they're equal", () => {
    expect(topIds(7, 9, 10, 9)).toEqual([2, 1, 3, 0]);
  });

  it("leaves out gigs with no rating", () => {
    expect(topIds(null, 1, null)).toEqual([1]);
    expect(topIds(null, null)).toEqual([]);
  });

  it("stops at ten, keeping the latest of those that tie", () => {
    expect(topIds(...Array<number>(12).fill(8), 9)).toEqual([
      12, 0, 1, 2, 3, 4, 5, 6, 7, 8,
    ]);
  });
});

describe("gigsPerYear", () => {
  it("runs from the first year to the latest, with 0 for an empty one", () => {
    const gigs = [
      gig({ night: "2025-12-31" }),
      gig({ night: "2025-01-01" }),
      gig({ night: "2023-08-26" }),
    ];
    expect(gigsPerYear(gigs)).toEqual([
      { year: 2023, gigs: 1 },
      { year: 2024, gigs: 0 },
      { year: 2025, gigs: 2 },
    ]);
  });

  it("counts two gigs on one date, and a festival once", () => {
    const gigs = [
      gig({ title: "Saltmarsh Weekender", artists: [PINES, MARA, NETTLE] }),
      gig({}),
    ];
    expect(gigsPerYear(gigs)).toEqual([{ year: 2025, gigs: 2 }]);
  });

  it("copes with an empty diary", () => {
    expect(gigsPerYear([])).toEqual([]);
  });
});
