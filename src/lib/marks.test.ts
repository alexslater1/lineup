import { describe, expect, it } from "vitest";
import type { Gig } from "./gigs.ts";
import {
  currentMarks,
  hasStatus,
  isCrossedOff,
  isCurrent,
  isPending,
  type GigMark,
  type Mark,
  type SavedMark,
} from "./marks.ts";

function saved(id: number, mark: Mark, markedAt: string): SavedMark<Mark> {
  return { id, mark, markedAt };
}

/** A gig with these artists playing. */
function gig(...artistIds: number[]): Gig {
  return {
    id: 1,
    venueId: "foundry",
    source: "dice",
    sourceId: "a1",
    night: "2027-03-01",
    startsAt: null,
    title: "Mara Quill",
    genre: null,
    priceFrom: null,
    priceTo: null,
    status: "scheduled",
    movedFrom: null,
    ticketUrl: "https://example.com/tickets/1",
    listed: true,
    artists: artistIds.map((id) => ({
      id,
      name: `Artist ${id}`,
      spotifyId: null,
      spotifyIsGuess: false,
      chosenPage: null,
      youtubeUrl: null,
      instagramUrl: null,
    })),
  };
}

const NONE = new Map<number, GigMark>();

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
    expect(isCrossedOff(gig(1, 2), marks, NONE)).toBe(true);
    expect(isCrossedOff(gig(1, 3), marks, NONE)).toBe(false);
  });

  it("changes back when a new artist joins the bill", () => {
    expect(isCrossedOff(gig(1, 2, 4), marks, NONE)).toBe(false);
  });

  it("changes back when a cross runs out", () => {
    const crosses = [
      saved(1, "cross", "2027-01-15T20:00:00Z"),
      saved(2, "cross", "2027-03-15T20:00:00Z"),
    ];
    const june = currentMarks(crosses, new Date("2027-06-01T00:00:00Z"));
    const august = currentMarks(crosses, new Date("2027-08-01T00:00:00Z"));
    expect(isCrossedOff(gig(1, 2), june, NONE)).toBe(true);
    expect(isCrossedOff(gig(1, 2), august, NONE)).toBe(false);
  });

  it.each<GigMark>(["interested", "going"])(
    "never counts a gig marked %s",
    (mark) => {
      expect(isCrossedOff(gig(1, 2), marks, new Map([[1, mark]]))).toBe(false);
      expect(isCrossedOff(gig(1, 2), marks, new Map([[9, mark]]))).toBe(true);
    },
  );

  it("leaves a gig with no artists listed alone", () => {
    expect(isCrossedOff(gig(), marks, NONE)).toBe(false);
  });
});

describe("hasStatus", () => {
  const marks = new Map<number, Mark>([
    [1, "cross"],
    [2, "tick"],
  ]);

  it("counts a gig as not judged yet if anyone has no mark", () => {
    expect(hasStatus(gig(1, 2), "unjudged", marks, NONE)).toBe(false);
    expect(hasStatus(gig(1, 3), "unjudged", marks, NONE)).toBe(true);
  });

  it("tells interested and going apart", () => {
    const going = new Map<number, GigMark>([[1, "going"]]);
    expect(hasStatus(gig(1), "going", marks, going)).toBe(true);
    expect(hasStatus(gig(1), "interested", marks, going)).toBe(false);
    expect(hasStatus(gig(1), "going", marks, NONE)).toBe(false);
  });
});

describe("isCurrent", () => {
  const going = new Map<number, GigMark>([[1, "going"]]);
  const interested = new Map<number, GigMark>([[1, "interested"]]);

  it("keeps any gig until its night is over", () => {
    expect(isCurrent(gig(), NONE, "2027-03-01")).toBe(true);
    expect(isCurrent(gig(), interested, "2027-03-01")).toBe(true);
  });

  it("then keeps it only if it was marked going", () => {
    expect(isCurrent(gig(), going, "2027-03-02")).toBe(true);
    expect(isCurrent(gig(), interested, "2027-03-02")).toBe(false);
    expect(isCurrent(gig(), NONE, "2027-03-02")).toBe(false);
  });
});

describe("isPending", () => {
  it("waits until the night of a going gig is over", () => {
    const going = new Map<number, GigMark>([[1, "going"]]);
    expect(isPending(gig(), going, "2027-03-01")).toBe(false);
    expect(isPending(gig(), going, "2027-03-02")).toBe(true);
  });

  it("leaves out a gig that was only marked interested", () => {
    const interested = new Map<number, GigMark>([[1, "interested"]]);
    expect(isPending(gig(), interested, "2027-03-02")).toBe(false);
    expect(isPending(gig(), NONE, "2027-03-02")).toBe(false);
  });
});
