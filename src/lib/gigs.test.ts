import { describe, expect, it } from "vitest";
import {
  changeText,
  gigsByVenue,
  priceText,
  staleText,
  whenText,
  type Gig,
  type Venue,
} from "./gigs.ts";

function gig(changes: Partial<Gig> = {}): Gig {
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
    artists: [],
    ...changes,
  };
}

function venue(id: string, name: string): Venue {
  return {
    id,
    name,
    listingsUrl: `https://example.com/${id}`,
    listed: true,
    collected: true,
    lastReadAt: "2027-03-01T03:17:00Z",
  };
}

describe("gigsByVenue", () => {
  it("keeps gigs on the first and last nights and none outside them", () => {
    const nights = ["2027-02-28", "2027-03-01", "2027-03-07", "2027-03-08"];
    const [row] = gigsByVenue(
      [venue("foundry", "The Foundry")],
      nights.map((night, id) => gig({ id, night })),
      "2027-03-01",
      "2027-03-07",
    );
    expect(row.gigs.map(({ id }) => id)).toEqual([1, 2]);
  });

  it("orders venues by name, ignoring a The, and keeps empty ones", () => {
    const rows = gigsByVenue(
      [
        venue("tramshed", "Tramshed Arena"),
        venue("foundry", "The Foundry"),
        venue("corn-hall", "Peckham Corn Hall"),
      ],
      [gig()],
      "2027-03-01",
      "2027-03-07",
    );
    expect(rows.map((row) => [row.venue.id, row.gigs.length])).toEqual([
      ["foundry", 1],
      ["corn-hall", 0],
      ["tramshed", 0],
    ]);
  });

  it("leaves out a venue off the list in weeks it has no gig", () => {
    const old = { ...venue("foundry", "The Foundry"), listed: false };
    const inWeek = (first: string, last: string) =>
      gigsByVenue([old], [gig()], first, last);
    expect(inWeek("2027-03-01", "2027-03-07")).toHaveLength(1);
    expect(inWeek("2027-03-08", "2027-03-14")).toEqual([]);
  });
});

describe("staleText", () => {
  const foundry = venue("foundry", "The Foundry");

  it("says when a venue was last read once that's over a week ago", () => {
    const at = (now: string) => staleText(foundry, new Date(now));
    expect(at("2027-03-08T03:17:00Z")).toBeNull();
    expect(at("2027-03-08T03:18:00Z")).toBe("Not updated since Mon 1 Mar");
  });

  it("gives the date in London", () => {
    const late = { ...foundry, lastReadAt: "2027-07-01T23:30:00Z" };
    expect(staleText(late, new Date("2027-07-10T12:00:00Z"))).toBe(
      "Not updated since Fri 2 Jul",
    );
  });

  it("says when a venue has never been read", () => {
    expect(staleText({ ...foundry, lastReadAt: null })).toBe("Not updated yet");
  });

  it("says nothing about a venue that's only a link", () => {
    const link = { ...foundry, collected: false, lastReadAt: null };
    expect(staleText(link)).toBeNull();
  });
});

describe("whenText", () => {
  it("gives the date and London time", () => {
    const summer = { night: "2027-07-09", startsAt: "2027-07-09T18:30:00Z" };
    expect(whenText(gig(summer))).toBe("Friday 9 July 2027, 19:30");
  });

  it("says which night a start after midnight belongs to", () => {
    const late = { night: "2027-03-05", startsAt: "2027-03-06T00:30:00Z" };
    expect(whenText(gig(late))).toBe(
      "Saturday 6 March 2027, 00:30 (Friday night)",
    );
  });

  it("says when only the date is known", () => {
    expect(whenText(gig())).toBe("Monday 1 March 2027, time not listed");
  });
});

describe("priceText", () => {
  it.each([
    [null, null, null],
    [0, 0, "Free"],
    [1100, 1100, "£11"],
    [850, 1275, "£8.50 to £12.75"],
    [0, 1000, "Free to £10"],
  ])("writes %j to %j as %j", (priceFrom, priceTo, text) => {
    expect(priceText(gig({ priceFrom, priceTo }))).toBe(text);
  });
});

describe("changeText", () => {
  it("says nothing about a gig that hasn't changed", () => {
    expect(changeText(gig())).toBeNull();
  });

  it("gives the old date of a gig that moved", () => {
    const moved = { movedFrom: "2027-02-26" };
    expect(changeText(gig(moved))).toBe("Moved from Fri 26 Feb");
    expect(changeText(gig({ ...moved, status: "cancelled" }))).toBe(
      "Cancelled",
    );
  });

  it("says a gig was rescheduled when the old date isn't known", () => {
    expect(changeText(gig({ status: "rescheduled" }))).toBe("Rescheduled");
  });

  it("says an upcoming gig is no longer listed, but not a past one", () => {
    const gone = gig({ listed: false });
    expect(changeText(gone, "2027-03-01")).toBe("No longer listed");
    expect(changeText(gone, "2027-03-02")).toBeNull();
  });

  it("still says a gig was cancelled once it's no longer listed", () => {
    const cancelled = gig({ listed: false, status: "cancelled" });
    expect(changeText(cancelled, "2027-03-01")).toBe("Cancelled");
  });
});
