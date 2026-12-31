import { afterEach, describe, expect, it, vi } from "vitest";
import { type DiceEvent, fetchEvents, readEvents } from "./dice.ts";

function event(name: string, changes: Partial<DiceEvent> = {}): DiceEvent {
  return {
    id: "event-1",
    name,
    url: "https://example.com/tickets",
    date: "2027-03-05T19:00:00Z",
    venue: "The Hall",
    type_tags: ["music:gig"],
    flags: ["going_ahead"],
    artists: [],
    lineup: [{ details: "Doors open" }],
    spotify_tracks: [],
    ticket_types: [ticket(1200)],
    ...changes,
  };
}

function ticket(total: number, sold_out = false) {
  return { price: { total }, sold_out };
}

const running = (...acts: string[]) => acts.map((details) => ({ details }));

const read = (listing: DiceEvent) => readEvents([listing], "The Hall");

const gigFrom = (name: string, changes?: Partial<DiceEvent>) =>
  read(event(name, changes)).gigs[0];

const billOf = (name: string, changes?: Partial<DiceEvent>) =>
  gigFrom(name, changes).artists.map((artist) => artist.name);

const reasonFor = (name: string, changes?: Partial<DiceEvent>) =>
  read(event(name, changes)).leftOut[0]?.reason;

describe("readEvents", () => {
  it("reads a gig", () => {
    expect(
      gigFrom(" Pale Kites ", {
        artists: ["Pale Kites"],
        spotify_tracks: [
          { open_url: "https://open.spotify.com/track/0123456789abcdefABCDEF" },
        ],
      }),
    ).toEqual({
      sourceId: "event-1",
      night: "2027-03-05",
      startsAt: "2027-03-05T19:00:00Z",
      title: "Pale Kites",
      genre: null,
      priceFrom: 1200,
      priceTo: 1200,
      status: "scheduled",
      ticketUrl: "https://example.com/tickets",
      artists: [
        {
          name: "Pale Kites",
          spotifyId: null,
          youtubeUrl: null,
          instagramUrl: null,
        },
      ],
      spotifyTrackId: "0123456789abcdefABCDEF",
    });
  });

  it("works out the night in London time", () => {
    // 5:30am and 6:30am in summer
    expect(gigFrom("Late", { date: "2027-07-10T04:30:00Z" }).night).toBe(
      "2027-07-09",
    );
    expect(gigFrom("Early", { date: "2027-07-10T05:30:00Z" }).night).toBe(
      "2027-07-10",
    );
  });

  it("puts together the artist list and the running order, as in the title", () => {
    expect(
      billOf("Pale Kites / Night Bus / Tin Lark", {
        artists: ["Tin Lark", "PALE KITES "],
        lineup: running(
          "Doors open",
          "Moth Lane",
          "Tin Lark",
          "Night Bus",
          "Pale Kites",
          "Curfew",
        ),
      }),
    ).toEqual(["PALE KITES", "Night Bus", "Tin Lark", "Moth Lane"]);
  });

  it("names an act once, with or without its The", () => {
    expect(
      billOf("Night Bus", {
        artists: ["The Night Bus"],
        lineup: running("Night Bus"),
      }),
    ).toEqual(["The Night Bus"]);
  });

  it("reads the title when no artists are given", () => {
    expect(
      billOf("Pale Kites + Night Bus", {
        lineup: running("Doors Open", "Special guests"),
      }),
    ).toEqual(["Pale Kites", "Night Bus"]);
  });

  it.each([
    ["music:dj", "DJ set"],
    ["music:party", "club night"],
    ["culture:film", "not music"],
  ])("leaves out %s", (type, reason) => {
    expect(reasonFor("Pale Kites", { type_tags: [type] })).toBe(reason);
  });

  it("leaves out club nights and tributes listed as gigs", () => {
    expect(reasonFor("The Hall House Party")).toBe("club night");
    expect(reasonFor("Pale Kates: a tribute to Pale Kites")).toBe(
      "tribute act",
    );
  });

  it("keeps a gig whose type is missing", () => {
    expect(gigFrom("Pale Kites", { type_tags: [] })).toBeDefined();
  });

  it("leaves out a promoter's gigs at other venues", () => {
    expect(reasonFor("Pale Kites", { venue: "The Barn" })).toBe(
      "at another venue",
    );
  });

  it("gives the price range of the tickets left", () => {
    expect(
      gigFrom("Pale Kites", {
        ticket_types: [ticket(800, true), ticket(1500), ticket(1100)],
      }),
    ).toMatchObject({ priceFrom: 1100, priceTo: 1500 });
  });

  it("still gives prices when sold out, and none when there are no tickets", () => {
    expect(
      gigFrom("Pale Kites", { ticket_types: [ticket(800, true)] }),
    ).toMatchObject({ priceFrom: 800, priceTo: 800 });
    expect(gigFrom("Pale Kites", { ticket_types: [] })).toMatchObject({
      priceFrom: null,
      priceTo: null,
    });
  });

  it.each(["cancelled", "postponed", "rescheduled"])(
    "shows a %s gig",
    (flag) => {
      expect(gigFrom("Pale Kites", { flags: [flag] }).status).toBe(flag);
    },
  );
});

describe("fetchEvents", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("asks for the gigs in the page's widget, with its key", async () => {
    const page = `<script>DiceEventListWidget.create({"layout":"list",
      "apiKey":"made-up","__pc":{},"venues":["The Hall"]});</script>`;
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce(new Response(page))
      .mockResolvedValueOnce(Response.json({ data: [event("Pale Kites")] }));
    vi.stubGlobal("fetch", fetchPage);

    const events = await fetchEvents("https://example.com/gigs");
    expect(events.map(({ name }) => name)).toEqual(["Pale Kites"]);
    const [url, { headers }] = fetchPage.mock.calls[1];
    expect(new URL(url).searchParams.getAll("filter[venues][]")).toEqual([
      "The Hall",
    ]);
    expect(headers["x-api-key"]).toBe("made-up");
  });

  it("fails when the page has no widget", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<p>Hi")));
    await expect(fetchEvents("https://example.com/gigs")).rejects.toThrow(
      "no DICE widget",
    );
  });
});
