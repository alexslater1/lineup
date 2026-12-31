import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { createTestDatabase } from "../db/testDatabase.ts";
import type { GigArtist, SourcedGig } from "./gig.ts";
import {
  claimDailyRead,
  type Query,
  saveArtistPage,
  saveGigs,
  saveVenues,
  uncheckedArtists,
} from "./store.ts";
import type { Venue } from "./venues.ts";

const HALL: Venue = {
  id: "hall",
  name: "The Hall",
  listingsUrl: "https://example.com/hall",
  ticketmasterIds: ["venue-1"],
};
const ATTIC: Venue = {
  id: "attic",
  name: "The Attic",
  listingsUrl: "https://example.com/attic",
  diceName: "The Attic",
};
const SPOTIFY_ID = "0000000000000000000001";

let db: PGlite;
let query: Query;

beforeEach(async () => {
  db = await createTestDatabase();
  await db.exec("set role lineup_job");
  query = async (statement, values) => (await db.query(statement, values)).rows;
  await saveVenues(query, [HALL, ATTIC]);
});

function act(name: string, links: Partial<GigArtist> = {}): GigArtist {
  return {
    name,
    spotifyId: null,
    youtubeUrl: null,
    instagramUrl: null,
    ...links,
  };
}

function gig(sourceId: string, changes: Partial<SourcedGig> = {}): SourcedGig {
  return {
    source: "ticketmaster",
    sourceId,
    night: "2027-03-05",
    startsAt: "2027-03-05T19:00:00Z",
    title: "Pale Kites",
    genre: null,
    priceFrom: 1200,
    priceTo: 1500,
    status: "scheduled",
    ticketUrl: "https://example.com/tickets",
    artists: [act("Pale Kites")],
    spotifyTrackId: null,
    ...changes,
  };
}

const saveAtHall = (...gigs: SourcedGig[]) => saveGigs(query, HALL.id, gigs);
const saveAtAttic = (...gigs: SourcedGig[]) =>
  saveGigs(
    query,
    ATTIC.id,
    gigs.map((listing) => ({ ...listing, source: "dice" })),
  );

/** Does what only the owner can, then goes back to being the job. */
const asOwner = (statement: string) =>
  db.exec(`reset role; ${statement}; set role lineup_job;`);

const markGig = (sourceId: string) =>
  asOwner(
    `insert into lineup.gig_marks (gig_id, mark)
      select id, 'going' from lineup.gigs where source_id = '${sourceId}'`,
  );

const isMarked = async (sourceId: string) => {
  const [saved] = await query(
    "select lineup.is_marked(id) as marked from lineup.gigs where source_id = $1",
    [sourceId],
  );
  return (saved as { marked: boolean }).marked;
};

const addByHand = (sourceId: string, venueId: string, night = "2027-03-05") =>
  asOwner(
    `select lineup.save_gig('${JSON.stringify({
      sourceId,
      venueId,
      night,
      title: "Zoe Lark",
      artists: [{ name: "Zoe Lark", matchName: "zoelark" }],
    })}')`,
  );

const savedGigs = () =>
  query(
    `select id, venue_id, source_id, night::text, moved_from::text, listed
      from lineup.gigs order by source_id`,
  );

const savedBills = () =>
  query(
    `select source_id, string_agg(name, ', ' order by position) as bill
      from lineup.gig_artists
      join lineup.gigs on gigs.id = gig_id
      join lineup.artists on artists.id = artist_id
      group by source_id order by source_id`,
  );

describe("saveGigs", () => {
  it("saves a gig as it was listed", async () => {
    await saveAtHall(gig("a"));
    const [saved] = await query(
      `select title, starts_at, genre, price_from, price_to, status, ticket_url,
        moved_from from lineup.gigs`,
    );
    expect(saved).toEqual({
      title: "Pale Kites",
      starts_at: new Date("2027-03-05T19:00:00Z"),
      genre: null,
      price_from: 1200,
      price_to: 1500,
      status: "scheduled",
      ticket_url: "https://example.com/tickets",
      moved_from: null,
    });
  });

  it("keeps a moved gig as the same row, with its old night", async () => {
    await saveAtHall(gig("a"));
    const [before] = (await savedGigs()) as { id: number }[];
    const moved = gig("a", { night: "2027-04-09" });
    await saveAtHall(moved);
    await saveAtHall(moved);
    expect(await savedGigs()).toEqual([
      {
        id: before.id,
        venue_id: "hall",
        source_id: "a",
        night: "2027-04-09",
        moved_from: "2027-03-05",
        listed: true,
      },
    ]);
  });

  it("removes only that venue's gigs that are no longer listed", async () => {
    await saveAtHall(gig("a"), gig("b"));
    await saveAtAttic(gig("c"));
    await saveAtHall(gig("b"));
    expect(await savedGigs()).toMatchObject([
      { source_id: "b" },
      { source_id: "c" },
    ]);
  });

  it("empties a venue with nothing listed", async () => {
    await saveAtHall(gig("a"));
    await saveAtHall();
    expect(await savedGigs()).toEqual([]);
  });

  it("keeps a marked gig that's no longer listed, with its line-up", async () => {
    await saveAtHall(gig("a"), gig("b"));
    await markGig("a");
    await saveAtHall(
      gig("c", { title: "Night Bus", artists: [act("Night Bus")] }),
    );
    expect(await savedGigs()).toMatchObject([
      { source_id: "a", listed: false },
      { source_id: "c", listed: true },
    ]);
    expect(await savedBills()).toEqual([
      { source_id: "a", bill: "Pale Kites" },
      { source_id: "c", bill: "Night Bus" },
    ]);
  });

  it("lists a marked gig again when it comes back", async () => {
    await saveAtHall(gig("a"));
    await markGig("a");
    const [before] = (await savedGigs()) as { id: number }[];
    await saveAtHall();
    await saveAtHall(gig("a"));
    expect(await savedGigs()).toMatchObject([{ id: before.id, listed: true }]);
  });

  it("removes a gig that's no longer listed once its mark goes", async () => {
    await saveAtHall(gig("a"));
    await markGig("a");
    await saveAtHall();
    await asOwner("delete from lineup.gig_marks");
    await saveAtHall();
    expect(await savedGigs()).toEqual([]);
  });

  it("gives a gig's row to its new listing, with its mark", async () => {
    await saveAtHall(gig("a"));
    await markGig("a");
    const [before] = (await savedGigs()) as { id: number }[];
    const relisted = gig("b", {
      startsAt: "2027-03-05T20:00:00Z",
      title: "Pale Kites + Night Bus",
      artists: [act("Pale Kites"), act("Night Bus")],
    });
    await saveAtHall(relisted);
    expect(await savedGigs()).toEqual([
      { ...before, source_id: "b", listed: true },
    ]);
    expect(await savedBills()).toEqual([
      { source_id: "b", bill: "Pale Kites, Night Bus" },
    ]);
    expect(await isMarked("b")).toBe(true);
  });

  it("keeps a mark when the venue changes source, and back again", async () => {
    await saveAtHall(gig("a"));
    await markGig("a");
    const [before] = (await savedGigs()) as { id: number }[];
    await saveAtHall(gig("1", { source: "hall-site" }));
    expect(await savedGigs()).toMatchObject([
      { id: before.id, source_id: "1", listed: true },
    ]);
    await saveAtHall(gig("a"));
    expect(await savedGigs()).toEqual([before]);
  });

  it("knows a venue's own site gives the time doors open", async () => {
    const doors = { startsAt: "2027-03-05T18:00:00Z", isDoorsTime: true };
    await saveAtHall(gig("1", { ...doors, source: HALL.id }));
    const [before] = (await savedGigs()) as { id: number }[];
    await markGig("1");
    await saveAtHall(gig("a", { startsAt: "2027-03-05T21:30:00Z" }));
    expect(await savedGigs()).toMatchObject([
      { id: before.id, source_id: "a", listed: true },
    ]);
  });

  it("saves a venue's gigs from two sources, even with the same ID", async () => {
    const nightBus = gig("1", {
      source: HALL.id,
      title: "Night Bus",
      artists: [act("Night Bus")],
    });
    await saveAtHall(gig("1"), nightBus);
    const before = await savedGigs();
    expect(before).toHaveLength(2);
    await saveAtHall(gig("1"), nightBus);
    expect(await savedGigs()).toEqual(before);
    expect(
      await query(
        `select source, name from lineup.gigs
          join lineup.gig_artists on gig_id = gigs.id
          join lineup.artists on artists.id = artist_id order by source`,
      ),
    ).toEqual([
      { source: "hall", name: "Night Bus" },
      { source: "ticketmaster", name: "Pale Kites" },
    ]);
    await saveAtHall(gig("1"));
    expect(await savedGigs()).toHaveLength(1);
  });

  it("keeps a mark when Ticketmaster lists a gig from the venue's site", async () => {
    const other = gig("b", {
      title: "Night Bus",
      artists: [act("Night Bus")],
    });
    await saveAtHall(other, gig("/kites", { source: HALL.id }));
    await markGig("/kites");
    await saveAtHall(other, gig("a"));
    expect(await savedGigs()).toMatchObject([
      { source_id: "a", listed: true },
      { source_id: "b", listed: true },
    ]);
    expect(await isMarked("a")).toBe(true);
  });

  it("finds the marked gig when its listing had already gone", async () => {
    await saveAtHall(gig("a"));
    await markGig("a");
    await saveAtHall();
    await saveAtHall(gig("b"));
    expect(await savedGigs()).toMatchObject([{ source_id: "b", listed: true }]);
    expect(await isMarked("b")).toBe(true);
  });

  it("doesn't take a gig's row while its own listing is still there", async () => {
    await saveAtHall(gig("a"));
    await markGig("a");
    await saveAtHall(gig("b"), gig("a"));
    expect(await savedGigs()).toMatchObject([
      { source_id: "a" },
      { source_id: "b" },
    ]);
    expect(await isMarked("a")).toBe(true);
    expect(await isMarked("b")).toBe(false);
  });

  it("doesn't swap two shows in one night when both get new listings", async () => {
    const early = { startsAt: "2027-03-05T17:00:00Z" };
    const late = { startsAt: "2027-03-05T19:30:00Z" };
    await saveAtHall(gig("a", early), gig("b", late));
    await markGig("b");
    await saveAtHall(gig("c", late), gig("d", early));
    expect(await savedGigs()).toMatchObject([
      { source_id: "c" },
      { source_id: "d" },
    ]);
    expect(await isMarked("c")).toBe(true);
    expect(await isMarked("d")).toBe(false);
  });

  it("prefers the marked one of two rows for the same gig", async () => {
    await saveAtHall(gig("a"), gig("b"));
    await markGig("b");
    await saveAtHall(gig("c"));
    expect(await savedGigs()).toMatchObject([{ source_id: "c" }]);
    expect(await isMarked("c")).toBe(true);
  });

  it("follows a listing to another venue without taking a row there", async () => {
    await saveAtHall(gig("a"));
    await saveGigs(query, ATTIC.id, [gig("b")]);
    await markGig("a");
    await saveGigs(query, ATTIC.id, [gig("a")]);
    expect(await savedGigs()).toMatchObject([
      { venue_id: "attic", source_id: "a" },
    ]);
    expect(await isMarked("a")).toBe(true);
  });

  it("doesn't save a listing for a gig added by hand", async () => {
    await saveAtHall(gig("a", { artists: [act("Zoe Lark")] }));
    await addByHand("x", HALL.id);
    const listings = [
      gig("a", { artists: [act("Zoe Lark"), act("Night Bus")] }),
      gig("b"),
    ];
    await saveAtHall(...listings);
    await saveAtHall(...listings);
    expect(await savedGigs()).toMatchObject([
      { source_id: "b" },
      { source_id: "x" },
    ]);
    expect(await savedBills()).toEqual([
      { source_id: "b", bill: "Pale Kites" },
      { source_id: "x", bill: "Zoe Lark" },
    ]);
  });

  it("keeps a marked listing even if the gig was added by hand too", async () => {
    const listing = gig("a", { artists: [act("Zoe Lark")] });
    await saveAtHall(listing);
    await markGig("a");
    await addByHand("x", HALL.id);
    await saveAtHall(listing);
    expect(await savedGigs()).toMatchObject([
      { source_id: "a", listed: true },
      { source_id: "x", listed: true },
    ]);
  });

  it("leaves gigs added by hand alone, past ones included", async () => {
    await addByHand("x", HALL.id);
    await addByHand("y", HALL.id, "2026-03-05");
    const before = await savedGigs();
    await saveAtHall(gig("a"));
    await saveAtHall();
    expect(await savedGigs()).toEqual(before);
    expect(await savedBills()).toEqual([
      { source_id: "x", bill: "Zoe Lark" },
      { source_id: "y", bill: "Zoe Lark" },
    ]);
  });

  it("follows a changed line-up", async () => {
    await saveAtHall(
      gig("a", { artists: [act("Pale Kites"), act("Night Bus")] }),
    );
    await saveAtHall(
      gig("a", { artists: [act("Zoe Lark"), act("Pale Kites")] }),
    );
    expect(await savedBills()).toEqual([
      { source_id: "a", bill: "Zoe Lark, Pale Kites" },
    ]);
  });

  it("keeps one artist across spellings, venues and repeats on a bill", async () => {
    await saveAtHall(
      gig("a", { artists: [act("The Night Bus"), act("Night Bus")] }),
    );
    await saveAtAttic(gig("b", { artists: [act("NIGHT BUS")] }));
    expect(await savedBills()).toEqual([
      { source_id: "a", bill: "The Night Bus" },
      { source_id: "b", bill: "The Night Bus" },
    ]);
  });

  it("keeps artists and their marks when their gig goes", async () => {
    await saveAtHall(gig("a"));
    await asOwner(
      `insert into lineup.artist_marks (artist_id, mark)
        select id, 'cross' from lineup.artists`,
    );
    await saveAtHall();
    await saveAtHall(gig("b"));
    await db.exec("reset role");
    expect(
      await query(
        `select source_id, mark from lineup.artist_marks
          join lineup.gig_artists using (artist_id)
          join lineup.gigs on gigs.id = gig_id`,
      ),
    ).toEqual([{ source_id: "b", mark: "cross" }]);
  });

  it("keeps an artist's links when another listing has none", async () => {
    const links = {
      spotifyId: SPOTIFY_ID,
      youtubeUrl: "https://example.com/video",
    };
    await saveAtHall(gig("a", { artists: [act("Pale Kites", links)] }));
    await saveAtHall(gig("a"));
    expect(
      await query("select spotify_id, youtube_url from lineup.artists"),
    ).toEqual([{ spotify_id: SPOTIFY_ID, youtube_url: links.youtubeUrl }]);
  });

  it("replaces a guessed Spotify page with a listed one", async () => {
    await saveAtHall(gig("a"));
    await query(
      `update lineup.artists set spotify_is_guess = true,
        spotify_id = '0000000000000000000009'`,
    );
    await saveAtHall(gig("a"));
    const guess = "select spotify_id, spotify_is_guess from lineup.artists";
    expect(await query(guess)).toMatchObject([{ spotify_is_guess: true }]);
    await saveAtHall(
      gig("a", { artists: [act("Pale Kites", { spotifyId: SPOTIFY_ID })] }),
    );
    expect(await query(guess)).toEqual([
      { spotify_id: SPOTIFY_ID, spotify_is_guess: false },
    ]);
  });

  it("leaves a chosen Spotify page alone", async () => {
    const listed = gig("a", {
      artists: [act("Pale Kites", { spotifyId: SPOTIFY_ID })],
    });
    const chosenId = "0000000000000000000002";
    await saveAtHall(listed);
    await asOwner(
      `insert into lineup.artist_pages (artist_id, spotify_id)
        select id, '${chosenId}' from lineup.artists`,
    );
    await saveAtHall(listed);
    await db.exec("reset role");
    expect(await query("select spotify_id from lineup.artist_pages")).toEqual([
      { spotify_id: chosenId },
    ]);
  });
});

describe("saveVenues", () => {
  const savedVenues = () =>
    query("select id, listed from lineup.venues order by id");

  it("updates a venue and removes one taken off the list", async () => {
    await saveAtHall(gig("a"));
    await saveAtAttic(gig("b"));
    await saveVenues(query, [{ ...HALL, name: "The New Hall" }]);
    expect(await query("select id, name from lineup.venues")).toEqual([
      { id: "hall", name: "The New Hall" },
    ]);
    expect(await savedGigs()).toMatchObject([{ source_id: "a" }]);
  });

  it("keeps a venue taken off the list for a marked gig, but not its others", async () => {
    await saveAtAttic(gig("a"), gig("b"));
    await markGig("a");
    await saveVenues(query, [HALL]);
    await saveVenues(query, [HALL]);
    expect(await savedVenues()).toEqual([
      { id: "attic", listed: false },
      { id: "hall", listed: true },
    ]);
    expect(await savedGigs()).toMatchObject([
      { source_id: "a", listed: false },
    ]);
    expect(await savedBills()).toEqual([
      { source_id: "a", bill: "Pale Kites" },
    ]);
  });

  it("keeps a venue taken off the list for a gig added by hand", async () => {
    await saveAtAttic(gig("a"));
    await addByHand("x", ATTIC.id);
    await saveVenues(query, [HALL]);
    expect(await savedVenues()).toEqual([
      { id: "attic", listed: false },
      { id: "hall", listed: true },
    ]);
    expect(await savedGigs()).toMatchObject([{ source_id: "x", listed: true }]);
    expect(await savedBills()).toEqual([{ source_id: "x", bill: "Zoe Lark" }]);
  });

  it("keeps a venue that's only linked to, for gigs added by hand", async () => {
    await saveAtAttic(gig("a"));
    await addByHand("x", ATTIC.id, "2027-03-06");
    await saveVenues(query, [HALL], [ATTIC]);
    expect(
      await query(
        "select id, listed, collected from lineup.venues order by id",
      ),
    ).toEqual([
      { id: "attic", listed: true, collected: false },
      { id: "hall", listed: true, collected: true },
    ]);
    expect(await savedGigs()).toMatchObject([{ source_id: "x", listed: true }]);
  });

  it("lists the venue again if it's put back", async () => {
    await saveAtAttic(gig("a"));
    await markGig("a");
    await saveVenues(query, [HALL]);
    await saveVenues(query, [HALL, ATTIC]);
    expect(await savedVenues()).toEqual([
      { id: "attic", listed: true },
      { id: "hall", listed: true },
    ]);
  });
});

describe("claimDailyRead", () => {
  it("allows one read a day for each venue", async () => {
    expect(await claimDailyRead(query, ATTIC.id)).toBe(true);
    expect(await claimDailyRead(query, ATTIC.id)).toBe(false);
    expect(await claimDailyRead(query, HALL.id)).toBe(true);
  });

  it("allows another the next day", async () => {
    await query(
      "update lineup.venues set last_asked_at = now() - interval '1 day'",
    );
    expect(await claimDailyRead(query, ATTIC.id)).toBe(true);
  });
});

describe("uncheckedArtists", () => {
  const namesToCheck = async (limit = 10) =>
    (await uncheckedArtists(query, [HALL.id], limit)).map(({ name }) => name);

  it("gives artists without a page, soonest gig first", async () => {
    const listed = act("Tin Lark", { spotifyId: SPOTIFY_ID });
    await saveAtHall(
      gig("a", { night: "2027-05-01", artists: [act("Pale Kites")] }),
      gig("b", { night: "2027-04-01", artists: [act("Night Bus"), listed] }),
      gig("c", { night: "2027-03-01", artists: [act("Pale Kites")] }),
    );
    expect(await namesToCheck()).toEqual(["Pale Kites", "Night Bus"]);
    expect(await namesToCheck(1)).toEqual(["Pale Kites"]);
  });

  it("gives each artist once, whether or not a page was found", async () => {
    await saveAtHall(
      gig("a", { artists: [act("Pale Kites"), act("Night Bus")] }),
    );
    await saveArtistPage(query, "palekites", {
      spotifyId: SPOTIFY_ID,
      isGuess: true,
    });
    await saveArtistPage(query, "nightbus", null);
    expect(await namesToCheck()).toEqual([]);
    expect(
      await query(
        "select spotify_id, spotify_is_guess from lineup.artists order by id",
      ),
    ).toEqual(
      expect.arrayContaining([
        { spotify_id: SPOTIFY_ID, spotify_is_guess: true },
        { spotify_id: null, spotify_is_guess: false },
      ]),
    );
  });

  it("leaves out artists only playing at other venues", async () => {
    await saveAtHall(gig("a"));
    await saveAtAttic(gig("b", { artists: [act("Night Bus")] }));
    expect(await namesToCheck()).toEqual(["Pale Kites"]);
  });

  it("leaves out artists with nothing coming up", async () => {
    await saveAtHall(gig("a"));
    await saveAtHall();
    expect(await namesToCheck()).toEqual([]);
  });
});
