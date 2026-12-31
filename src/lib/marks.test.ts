import { describe, expect, it } from "vitest";
import type { Gig } from "./gigs.ts";
import {
  currentMarks,
  hasUnjudged,
  isCrossedOff,
  type ArtistMark,
  type Mark,
} from "./marks.ts";

function saved(artistId: number, mark: Mark, markedAt: string): ArtistMark {
  return { artistId, mark, markedAt };
}

/** A gig with these artists playing. */
function gig(...artistIds: number[]): Gig {
  return {
    id: 1,
    venueId: "foundry",
    night: "2027-03-01",
    startsAt: null,
    title: "Mara Quill",
    genre: null,
    priceFrom: null,
    priceTo: null,
    status: "scheduled",
    movedFrom: null,
    ticketUrl: "https://example.com/tickets/1",
    artists: artistIds.map((id) => ({
      id,
      name: `Artist ${id}`,
      spotifyId: null,
      spotifyIsGuess: false,
      youtubeUrl: null,
      instagramUrl: null,
    })),
  };
}

describe("currentMarks", () => {
  const cross = [saved(1, "cross", "2027-01-15T20:00:00+00:00")];

  it("drops a cross after six months", () => {
    const before = new Date("2027-07-15T19:59:00Z");
    const after = new Date("2027-07-15T20:01:00Z");
    expect(currentMarks(cross, before).get(1)).toBe("cross");
    expect(currentMarks(cross, after).has(1)).toBe(false);
  });

  it("keeps a tick or heard for good", () => {
    const old = [
      saved(1, "tick", "2027-01-15T20:00:00Z"),
      saved(2, "heard", "2027-01-15T20:00:00Z"),
    ];
    const marks = currentMarks(old, new Date("2030-01-01T00:00:00Z"));
    expect([...marks]).toEqual([
      [1, "tick"],
      [2, "heard"],
    ]);
  });
});

describe("isCrossedOff", () => {
  const marks = new Map<number, Mark>([
    [1, "cross"],
    [2, "cross"],
    [3, "heard"],
  ]);

  it("needs every artist to be crossed", () => {
    expect(isCrossedOff(gig(1, 2), marks)).toBe(true);
    expect(isCrossedOff(gig(1, 3), marks)).toBe(false);
  });

  it("changes back when a new artist joins the bill", () => {
    expect(isCrossedOff(gig(1, 2, 4), marks)).toBe(false);
  });

  it("changes back when a cross runs out", () => {
    const crosses = [
      saved(1, "cross", "2027-01-15T20:00:00Z"),
      saved(2, "cross", "2027-03-15T20:00:00Z"),
    ];
    const june = currentMarks(crosses, new Date("2027-06-01T00:00:00Z"));
    const august = currentMarks(crosses, new Date("2027-08-01T00:00:00Z"));
    expect(isCrossedOff(gig(1, 2), june)).toBe(true);
    expect(isCrossedOff(gig(1, 2), august)).toBe(false);
  });

  it("leaves a gig with no artists listed alone", () => {
    expect(isCrossedOff(gig(), marks)).toBe(false);
  });
});

describe("hasUnjudged", () => {
  it("looks for anyone without a mark", () => {
    const marks = new Map<number, Mark>([
      [1, "cross"],
      [2, "tick"],
    ]);
    expect(hasUnjudged(gig(1, 2), marks)).toBe(false);
    expect(hasUnjudged(gig(1, 3), marks)).toBe(true);
  });
});
