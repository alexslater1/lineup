import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fetchEvents,
  readEvents,
  type TicketmasterAttraction,
  type TicketmasterEvent,
} from "./ticketmaster.ts";

function act(name: string, subType = "Band"): TicketmasterAttraction {
  return { name, classifications: [{ subType: { name: subType } }] };
}

let lastId = 0;

function event(
  name: string,
  attractions: TicketmasterAttraction[] = [act(name)],
  changes: Partial<TicketmasterEvent> = {},
): TicketmasterEvent {
  return {
    id: `event-${++lastId}`,
    name,
    url: "https://example.com/tickets",
    dates: {
      start: {
        localDate: "2027-03-05",
        localTime: "19:00:00",
        dateTime: "2027-03-05T19:00:00Z",
      },
    },
    classifications: [{ segment: { name: "Music" }, genre: { name: "Rock" } }],
    _embedded: { attractions },
    ...changes,
  };
}

function on(localDate: string, localTime?: string): TicketmasterEvent["dates"] {
  return { start: { localDate, localTime } };
}

const billOf = (listing: TicketmasterEvent) =>
  readEvents([listing]).gigs[0]?.artists.map(({ name }) => name);

const reasonFor = (listing: TicketmasterEvent) =>
  readEvents([listing]).leftOut[0]?.reason;

describe("readEvents", () => {
  it("reads a gig", () => {
    const { gigs } = readEvents([
      event("Pale Kites - Autumn Tour", [
        {
          name: "Pale Kites",
          externalLinks: {
            spotify: [
              {
                url: "https://open.spotify.com/intl-de/artist/0123456789abcdefABCDEF?si=x",
              },
            ],
            youtube: [{ url: "https://www.youtube.com/palekites" }],
          },
        },
        act("Night Bus"),
      ]),
    ]);
    expect(gigs).toEqual([
      {
        sourceId: expect.any(String),
        night: "2027-03-05",
        startsAt: "2027-03-05T19:00:00Z",
        title: "Pale Kites - Autumn Tour",
        genre: "Rock",
        priceFrom: null,
        priceTo: null,
        status: "scheduled",
        ticketUrl: "https://example.com/tickets",
        artists: [
          {
            name: "Pale Kites",
            spotifyId: "0123456789abcdefABCDEF",
            youtubeUrl: "https://www.youtube.com/palekites",
            instagramUrl: null,
          },
          {
            name: "Night Bus",
            spotifyId: null,
            youtubeUrl: null,
            instagramUrl: null,
          },
        ],
        spotifyTrackId: null,
      },
    ]);
  });

  it("ignores Spotify links that aren't to an artist", () => {
    const { gigs } = readEvents([
      event("Pale Kites", [
        {
          name: "Pale Kites",
          externalLinks: {
            spotify: [
              { url: "https://open.spotify.com/album/0123456789abcdefABCDEF" },
            ],
          },
        },
      ]),
    ]);
    expect(gigs[0].artists[0].spotifyId).toBeNull();
  });

  it("counts a start after midnight as the night before", () => {
    const late = event("Pale Kites", undefined, {
      dates: on("2027-03-06", "00:30:00"),
    });
    expect(readEvents([late]).gigs[0].night).toBe("2027-03-05");
  });

  it("keeps a gig with a date but no time", () => {
    const listing = event("Pale Kites", undefined, { dates: on("2027-03-05") });
    expect(readEvents([listing]).gigs[0]).toMatchObject({
      night: "2027-03-05",
      startsAt: null,
    });
  });

  it.each(["cancelled", "postponed", "rescheduled"])(
    "shows a %s gig",
    (code) => {
      const listing = event("Pale Kites");
      listing.dates.status = { code };
      expect(readEvents([listing]).gigs[0].status).toBe(code);
    },
  );

  it("leaves the venue, promoters and festivals off the bill", () => {
    expect(
      billOf(
        event("Pale Kites", [
          {
            name: "The Hall",
            classifications: [{ type: { name: "Venue Based" } }],
          },
          act("Moth Lane Presents"),
          act("Moth Lane Weekend", "Festival"),
          act(""),
          act("Pale Kites"),
          act("PALE KITES"),
        ]),
      ),
    ).toEqual(["Pale Kites"]);
  });

  it("reads the title when no artists are given", () => {
    expect(billOf(event("PALE KITES + NIGHT BUS + SUPPORTS TBC", []))).toEqual([
      "PALE KITES",
      "NIGHT BUS",
    ]);
  });

  it("keeps a gig whose type is missing", () => {
    const listing = event("Pale Kites", undefined, {
      classifications: [
        { segment: { name: "Undefined" }, genre: { name: "Undefined" } },
      ],
    });
    expect(readEvents([listing]).gigs[0].genre).toBeNull();
  });

  it("leaves out comedy and sport", () => {
    const listing = event("Pale Kites", undefined, {
      classifications: [{ segment: { name: "Arts & Theatre" } }],
    });
    expect(reasonFor(listing)).toBe("not music");
  });

  it.each([
    ["Pale Kates (Tribute to Pale Kites)", "tribute act"],
    ["Autumn Daytime Party", "club night"],
    ["New Year's Eve Party 2027", "club night"],
    ["Pub Quiz", "quiz, jam or open mic"],
    ["Pale Kites MOVED TO THE HALL", "moved to another venue"],
  ])("leaves out %s", (title, reason) => {
    expect(reasonFor(event(title))).toBe(reason);
  });

  it.each([
    "Party Kites",
    "Pale Kites Album Launch Party",
    "Pale Kites - moved to a new date",
    "Jam Merchants",
    "Pale Kites New Year's Eve",
  ])("keeps %s", (title) => {
    expect(readEvents([event(title)]).gigs).toHaveLength(1);
  });

  it("leaves out a bill that's mostly tributes", () => {
    const tribute = act("Pale Kates", "Tribute Band");
    const other = act("Night Bust", "Tribute Band");
    const original = act("Tin Lark");
    expect(reasonFor(event("All Dayer", [tribute, other, original]))).toBe(
      "tribute act",
    );
    expect(billOf(event("Two bands", [original, tribute]))).toHaveLength(2);
  });

  it("leaves out DJs unless a band is playing too", () => {
    const dj = act("Moth", "DJ");
    expect(reasonFor(event("Moth", [dj]))).toBe("DJ set");
    expect(billOf(event("Pale Kites", [act("Pale Kites"), dj]))).toHaveLength(
      2,
    );
  });

  it("shows a gig listed twice once, with the fuller bill", () => {
    const { gigs, leftOut } = readEvents([
      event("PALE KITES"),
      event("Pale Kites", [act("Pale Kites"), act("Night Bus")]),
    ]);
    expect(gigs).toHaveLength(1);
    expect(gigs[0].artists).toHaveLength(2);
    expect(leftOut.map(({ reason }) => reason)).toEqual(["listed twice"]);
  });

  it("prefers a repeat that's still on to a cancelled one", () => {
    const cancelled = event("Pale Kites", [
      act("Pale Kites"),
      act("Night Bus"),
    ]);
    cancelled.dates.status = { code: "cancelled" };
    const { gigs } = readEvents([cancelled, event("Pale Kites")]);
    expect(gigs.map(({ status }) => status)).toEqual(["scheduled"]);
  });

  it("keeps different gigs on the same night, and the same act on two nights", () => {
    const { gigs } = readEvents([
      event("Pale Kites"),
      event("Tin Lark"),
      event("Pale Kites", undefined, { dates: on("2027-03-06", "19:00:00") }),
    ]);
    expect(gigs).toHaveLength(3);
  });

  it("keeps a VIP package only when the gig isn't listed", () => {
    const vip = event("Pale Kites - VIP Packages", [
      act("Pale Kites"),
      act("Night Bus"),
    ]);
    expect(readEvents([vip]).gigs).toHaveLength(1);

    const { gigs, leftOut } = readEvents([vip, event("Pale Kites")]);
    expect(gigs.map(({ title }) => title)).toEqual(["Pale Kites"]);
    expect(leftOut[0].reason).toBe("ticket extra");
  });
});

describe("fetchEvents", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("reads every page", async () => {
    const answer = (name: string) =>
      Response.json({
        _embedded: { events: [event(name)] },
        page: { totalPages: 2 },
      });
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce(answer("Pale Kites"))
      .mockResolvedValueOnce(answer("Tin Lark"));
    vi.stubGlobal("fetch", fetchPage);

    const events = await fetchEvents(["venue-1"], "key");
    expect(events.map(({ name }) => name)).toEqual(["Pale Kites", "Tin Lark"]);
    expect(fetchPage.mock.calls[1][0]).toContain("page=1");
  });

  it("fails rather than returning part of a venue's gigs", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("", { status: 500 })),
    );
    await expect(fetchEvents(["venue-1"], "key")).rejects.toThrow("500");
  });
});
