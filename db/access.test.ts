import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { addDays, tonight } from "../src/lib/dates.ts";
import { createTestDatabase } from "./testDatabase.ts";

interface Person {
  role: string;
  claims: object;
}

const visitor: Person = { role: "anon", claims: {} };
const owner: Person = {
  role: "authenticated",
  claims: { app_metadata: { owner: true } },
};
const otherAccount: Person = {
  role: "authenticated",
  claims: { app_metadata: {}, user_metadata: { owner: true } },
};
const dailyJob: Person = { role: "lineup_job", claims: {} };

let db: PGlite;

beforeAll(async () => {
  db = await createTestDatabase();
  await db.exec(`
    insert into lineup.venues (id, name, listings_url)
      values ('boiler-room', 'The Boiler Room', 'https://example.com/gigs');
    insert into lineup.gigs
      (venue_id, source, source_id, night, title, ticket_url)
      values ('boiler-room', 'dice', 'a1', '${tonight()}', 'Mara Quill',
        'https://example.com/tickets');
    insert into lineup.artists (name, match_name)
      values ('Mara Quill', 'maraquill'), ('Static Orchard', 'staticorchard');
    insert into lineup.gig_artists (gig_id, artist_id, position)
      values (1, 1, 1);
    insert into lineup.artist_marks (artist_id, mark) values (1, 'tick');
    insert into lineup.artist_pages (artist_id, spotify_id)
      values (1, '0000000000000000000001');
    insert into lineup.gig_marks (gig_id, mark) values (1, 'going');
    insert into lineup.diary_gigs (source_id, night, venue, rating)
      values ('d1', '2019-05-11', 'The Old Granary', 8);
    insert into lineup.diary_artists (gig_id, artist_id, position)
      values (1, 1, 1);
    insert into lineup.diary_notes (gig_id, note) values (1, 'Lost my hat');
    create schema other_app;
    create table other_app.diary (entry text);
  `);
});

/** Runs queries as the database would for this person, then undoes them. */
function runAs(person: Person, ...queries: string[]) {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify(person.claims),
    ]);
    await tx.exec(`set local role ${person.role}`);
    let result = await tx.query(queries[0]);
    for (const query of queries.slice(1)) result = await tx.query(query);
    await tx.rollback();
    return result;
  });
}

const TABLES = [
  "venues",
  "gigs",
  "artists",
  "gig_artists",
  "artist_marks",
  "artist_pages",
  "diary_gigs",
  "diary_artists",
];
const PRIVATE_TABLES = ["lineup.schema_migrations", "other_app.diary"];

const ADD_MARK =
  "insert into lineup.artist_marks (artist_id, mark) values (2, 'cross')";
const CHANGE_MARK = [
  "update lineup.artist_marks set mark = 'heard'",
  "delete from lineup.artist_marks",
];
const ADD_PAGE =
  "insert into lineup.artist_pages (artist_id, spotify_id) values (2, null)";
const CHANGE_PAGE = [
  "update lineup.artist_pages set spotify_id = '0000000000000000000002'",
  "delete from lineup.artist_pages",
];
const MARK_GIG = [
  "insert into lineup.gig_marks (gig_id, mark) values (1, 'going') on conflict (gig_id) do update set mark = excluded.mark",
  "update lineup.gig_marks set mark = 'interested'",
  "delete from lineup.gig_marks",
];
const SAVE_GIG = `select lineup.save_gig('${JSON.stringify({
  sourceId: "b1",
  venueId: "boiler-room",
  night: "2027-07-09",
  startsAt: "2027-07-09T19:30",
  title: "Ines Calder, Mara Quill",
  price: 1250,
  ticketUrl: null,
  artists: [
    { name: "Ines Calder", matchName: "inescalder" },
    { name: "MARA QUILL", matchName: "maraquill" },
    { name: "Ines Calder", matchName: "inescalder" },
  ],
})}')`;
const SAVE_DIARY_GIG = `select lineup.save_diary_gig('${JSON.stringify({
  sourceId: "d2",
  night: "2022-08-20",
  venue: "Larkfield Park",
  city: "Leeds",
  title: "Larkfield Festival",
  setlistUrl: "https://example.com/setlist",
  artists: [
    { name: "Ines Calder", matchName: "inescalder" },
    { name: "MARA QUILL", matchName: "maraquill" },
    { name: "Ines Calder", matchName: "inescalder" },
  ],
})}')`;
const ADD_TO_DIARY = [
  "insert into lineup.diary_gigs (source_id, night, venue) values ('d3', '2020-02-01', 'The Old Granary')",
  "insert into lineup.diary_artists (gig_id, artist_id, position) values (1, 2, 2)",
  "insert into lineup.diary_notes (gig_id, note) values (1, 'Too loud') on conflict (gig_id) do update set note = excluded.note",
];
const CHANGE_DIARY = [
  "update lineup.diary_gigs set rating = 9",
  "update lineup.diary_artists set position = 2",
  "update lineup.diary_notes set note = 'Found my hat'",
  "delete from lineup.diary_notes",
  "delete from lineup.diary_artists",
  "delete from lineup.diary_gigs",
];
const CHANGE_LISTINGS = [
  "insert into lineup.venues (id, name, listings_url) values ('attic', 'The Attic', 'https://example.com')",
  "update lineup.venues set last_read_at = now()",
  "insert into lineup.gigs (venue_id, source, source_id, night, title, ticket_url) values ('boiler-room', 'dice', 'a2', '2027-03-06', 'Static Orchard', 'https://example.com')",
  "update lineup.gigs set night = '2027-03-07', moved_from = '2027-03-05'",
  "insert into lineup.artists (name, match_name) values ('Ines Calder', 'inescalder')",
  "update lineup.artists set spotify_checked_at = now() where id = 1",
  "insert into lineup.gig_artists (gig_id, artist_id, position) values (1, 2, 2)",
  "delete from lineup.gig_artists",
];

describe("a visitor", () => {
  it.each(TABLES)("can read %s", async (table) => {
    const { rows } = await runAs(visitor, `select * from lineup.${table}`);
    expect(rows).not.toHaveLength(0);
  });

  it.each([ADD_MARK, ...CHANGE_MARK, ...CHANGE_LISTINGS])(
    "can't run: %s",
    async (query) => {
      await expect(runAs(visitor, query)).rejects.toThrow("permission denied");
    },
  );

  it.each([
    "select * from lineup.gig_marks",
    "select lineup.is_marked(1)",
    "delete from lineup.gigs",
    SAVE_GIG,
    ADD_PAGE,
    ...CHANGE_PAGE,
    ...MARK_GIG,
    "select * from lineup.diary_notes",
    SAVE_DIARY_GIG,
    ...ADD_TO_DIARY,
    ...CHANGE_DIARY,
  ])("can't run: %s", async (query) => {
    await expect(runAs(visitor, query)).rejects.toThrow("permission denied");
  });

  it.each(PRIVATE_TABLES)("can't read %s", async (table) => {
    await expect(runAs(visitor, `select * from ${table}`)).rejects.toThrow(
      "permission denied",
    );
  });
});

describe("an account without the owner mark", () => {
  it.each([ADD_MARK, ADD_PAGE, SAVE_DIARY_GIG, ...ADD_TO_DIARY])(
    "can't run: %s",
    async (query) => {
      await expect(runAs(otherAccount, query)).rejects.toThrow(
        "row-level security",
      );
    },
  );

  // Postgres hides the rows instead of refusing the query
  it.each([
    ...CHANGE_MARK,
    ...CHANGE_PAGE,
    ...MARK_GIG.slice(1),
    ...CHANGE_DIARY,
  ])("changes nothing with: %s", async (query) => {
    expect((await runAs(otherAccount, query)).affectedRows).toBe(0);
  });

  it.each([
    SAVE_GIG,
    "insert into lineup.artists (name, match_name) values ('Ines Calder', 'inescalder')",
  ])("can't run: %s", async (query) => {
    await expect(runAs(otherAccount, query)).rejects.toThrow(
      "row-level security",
    );
  });

  it("can't change or delete a gig added by hand", async () => {
    for (const change of [
      "update lineup.gigs set night = '2027-07-10'",
      "delete from lineup.gigs",
      "delete from lineup.gig_artists",
    ]) {
      const { affectedRows } = await runAs(
        owner,
        SAVE_GIG,
        `select set_config('request.jwt.claims', '${JSON.stringify(otherAccount.claims)}', true)`,
        change,
      );
      expect(affectedRows).toBe(0);
    }
  });

  it("can't mark a gig, or see which are marked", async () => {
    await expect(runAs(otherAccount, MARK_GIG[0])).rejects.toThrow(
      "row-level security",
    );
    await expect(
      runAs(otherAccount, "select lineup.is_marked(1)"),
    ).rejects.toThrow("permission denied");
    const { rows } = await runAs(
      otherAccount,
      "select * from lineup.gig_marks",
    );
    expect(rows).toEqual([]);
  });

  it("can't see the diary's notes", async () => {
    const { rows } = await runAs(
      otherAccount,
      "select * from lineup.diary_notes",
    );
    expect(rows).toEqual([]);
  });
});

describe("a gig kept for its mark", () => {
  const LAST_NIGHT = addDays(tonight(), -1);

  /** Counts what someone can see of the gig after a change to it. */
  async function visibleAfter(change: string, person: Person) {
    const counts = `select
      (select count(*)::int from lineup.gigs) as gigs,
      (select count(*)::int from lineup.gig_artists) as places,
      (select count(*)::int from lineup.venues) as venues`;
    return db.transaction(async (tx) => {
      await tx.query(change);
      await tx.query("select set_config('request.jwt.claims', $1, true)", [
        JSON.stringify(person.claims),
      ]);
      await tx.exec(`set local role ${person.role}`);
      const { rows } = await tx.query(counts);
      await tx.rollback();
      return rows[0];
    });
  }

  describe.each([
    ["has passed", `update lineup.gigs set night = '${LAST_NIGHT}'`],
    ["is no longer listed", "update lineup.gigs set listed = false"],
  ])("that %s", (_, change) => {
    it.each([
      ["a visitor", visitor],
      ["another account", otherAccount],
    ])("is hidden from %s, line-up included", async (_, person) => {
      expect(await visibleAfter(change, person)).toEqual({
        gigs: 0,
        places: 0,
        venues: 1,
      });
    });

    it("is there for the owner", async () => {
      expect(await visibleAfter(change, owner)).toEqual({
        gigs: 1,
        places: 1,
        venues: 1,
      });
    });
  });

  it("only shows its venue to the owner once that's off the list", async () => {
    const change = "update lineup.venues set listed = false";
    expect(await visibleAfter(change, visitor)).toMatchObject({ venues: 0 });
    expect(await visibleAfter(change, otherAccount)).toMatchObject({
      venues: 0,
    });
    expect(await visibleAfter(change, owner)).toMatchObject({ venues: 1 });
  });
});

describe("the owner", () => {
  it.each([
    ADD_MARK,
    ...CHANGE_MARK,
    ADD_PAGE,
    ...CHANGE_PAGE,
    ...MARK_GIG,
    ...ADD_TO_DIARY,
    ...CHANGE_DIARY,
  ])("can run: %s", async (query) => {
    expect((await runAs(owner, query)).affectedRows).toBe(1);
  });

  it.each([
    "insert into lineup.venues (id, name, listings_url) values ('attic', 'The Attic', 'https://example.com')",
    "update lineup.venues set last_read_at = now()",
    "update lineup.artists set spotify_checked_at = now() where id = 1",
    "delete from lineup.artists",
  ])("can't run: %s", async (query) => {
    await expect(runAs(owner, query)).rejects.toThrow("permission denied");
  });

  it.each([
    "insert into lineup.gigs (venue_id, source, source_id, night, title) values ('boiler-room', 'dice', 'a2', '2027-03-06', 'Static Orchard')",
    "insert into lineup.gig_artists (gig_id, artist_id, position) values (1, 2, 2)",
  ])("can't add to the collected gigs with: %s", async (query) => {
    await expect(runAs(owner, query)).rejects.toThrow("row-level security");
  });

  it.each([
    "update lineup.gigs set night = '2027-03-07'",
    "delete from lineup.gig_artists",
    "delete from lineup.gigs",
  ])("changes no collected gig with: %s", async (query) => {
    expect((await runAs(owner, query)).affectedRows).toBe(0);
  });

  it("can only choose a page by its Spotify ID", async () => {
    await expect(
      runAs(owner, "update lineup.artist_pages set spotify_id = 'not-an-id'"),
    ).rejects.toThrow("artist_pages_spotify_id_check");
  });

  it.each(["artist_marks", "gig_marks"])(
    "can't use a mark %s doesn't have",
    async (table) => {
      await expect(
        runAs(owner, `update lineup.${table} set mark = 'maybe'`),
      ).rejects.toThrow(`${table}_mark_check`);
    },
  );
});

describe("a gig added by hand", () => {
  const READ_GIGS = `select source_id, starts_at, price_from, price_to,
      (select string_agg(name, ', ' order by position)
        from lineup.gig_artists join lineup.artists on artists.id = artist_id
        where gig_id = gigs.id) as bill
    from lineup.gigs where source = 'by-hand'`;

  it("is saved in London time, with artists already known kept as they were", async () => {
    const { rows } = await runAs(owner, SAVE_GIG, READ_GIGS);
    expect(rows).toEqual([
      {
        source_id: "b1",
        starts_at: new Date("2027-07-09T18:30:00Z"),
        price_from: 1250,
        price_to: 1250,
        bill: "Ines Calder, Mara Quill",
      },
    ]);
  });

  it("is updated when it's saved again, with the new line-up order", async () => {
    const changed = SAVE_GIG.replace("2027-07-09T19:30", "2027-07-09T20:00")
      .replace("Ines Calder", "Static Orchard")
      .replace("inescalder", "staticorchard");
    const { rows } = await runAs(owner, SAVE_GIG, changed, READ_GIGS);
    expect(rows).toMatchObject([
      {
        starts_at: new Date("2027-07-09T19:00:00Z"),
        bill: "Static Orchard, Mara Quill, Ines Calder",
      },
    ]);
  });

  it("lets the owner take an artist off the bill", async () => {
    const { rows } = await runAs(
      owner,
      SAVE_GIG,
      `delete from lineup.gig_artists where artist_id = 1
        and gig_id in (select id from lineup.gigs where source = 'by-hand')`,
      READ_GIGS,
    );
    expect(rows).toMatchObject([{ bill: "Ines Calder" }]);
  });

  const MARK_IT = `insert into lineup.gig_marks (gig_id, mark)
    select id, 'going' from lineup.gigs where source = 'by-hand'`;
  const DELETE_IT = "delete from lineup.gigs where source = 'by-hand'";

  it("can be deleted by the owner, with its line-up", async () => {
    const { rows } = await runAs(
      owner,
      SAVE_GIG,
      DELETE_IT,
      "select gig_id from lineup.gig_artists",
    );
    expect(rows).toEqual([{ gig_id: 1 }]);
  });

  it("can't be deleted while it's marked", async () => {
    await expect(runAs(owner, SAVE_GIG, MARK_IT, DELETE_IT)).rejects.toThrow(
      "gig_marks_gig_id_fkey",
    );
  });
});

describe("a gig in the diary", () => {
  const READ_DIARY = `select night::text, venue, city, title, rating, setlist_url,
      (select string_agg(name, ', ' order by position)
        from lineup.diary_artists join lineup.artists on artists.id = artist_id
        where gig_id = diary_gigs.id) as bill
    from lineup.diary_gigs where source_id = 'd2'`;

  it("is saved with its line-up, with artists already known kept as they were", async () => {
    const { rows } = await runAs(owner, SAVE_DIARY_GIG, READ_DIARY);
    expect(rows).toEqual([
      {
        night: "2022-08-20",
        venue: "Larkfield Park",
        city: "Leeds",
        title: "Larkfield Festival",
        rating: null,
        setlist_url: "https://example.com/setlist",
        bill: "Ines Calder, Mara Quill",
      },
    ]);
  });

  it("is corrected when it's saved again, and keeps its rating and setlist link", async () => {
    const corrected = SAVE_DIARY_GIG.replace("2022-08-20", "2022-08-21")
      .replace('"https://example.com/setlist"', "null")
      .replace("Ines Calder", "Static Orchard")
      .replace("inescalder", "staticorchard");
    const { rows } = await runAs(
      owner,
      SAVE_DIARY_GIG,
      "update lineup.diary_gigs set rating = 7 where source_id = 'd2'",
      corrected,
      READ_DIARY,
    );
    expect(rows).toMatchObject([
      {
        night: "2022-08-21",
        rating: 7,
        setlist_url: "https://example.com/setlist",
        bill: "Static Orchard, Mara Quill, Ines Calder",
      },
    ]);
  });

  it("remembers who was missed, and takes anyone else as seen", async () => {
    const missed = (seen: boolean) =>
      SAVE_DIARY_GIG.replace(
        '"matchName":"maraquill"',
        `"matchName":"maraquill","seen":${seen}`,
      );
    const readSeen = `select name, seen from lineup.diary_artists
      join lineup.artists on artists.id = artist_id
      join lineup.diary_gigs on diary_gigs.id = gig_id
      where source_id = 'd2' order by position`;

    expect((await runAs(owner, missed(false), readSeen)).rows).toEqual([
      { name: "Ines Calder", seen: true },
      { name: "Mara Quill", seen: false },
    ]);
    expect(
      (await runAs(owner, missed(false), missed(true), readSeen)).rows,
    ).toMatchObject([{ seen: true }, { seen: true }]);
  });

  it("takes its line-up and note away when it's deleted", async () => {
    const { rows } = await runAs(
      owner,
      "delete from lineup.diary_gigs",
      `select gig_id from lineup.diary_artists
        union all select gig_id from lineup.diary_notes`,
    );
    expect(rows).toEqual([]);
  });

  it.each([0, 11])("can't be rated %i", async (rating) => {
    await expect(
      runAs(owner, `update lineup.diary_gigs set rating = ${rating}`),
    ).rejects.toThrow("diary_gigs_rating_check");
  });
});

describe("the daily job", () => {
  it.each(CHANGE_LISTINGS)("can run: %s", async (query) => {
    expect((await runAs(dailyJob, query)).affectedRows).toBe(1);
  });

  it("deletes nothing when the gig is marked", async () => {
    const { affectedRows } = await runAs(dailyJob, "delete from lineup.gigs");
    expect(affectedRows).toBe(0);
  });

  it("takes an unmarked gig's line-up away with the gig", async () => {
    const { rows } = await runAs(
      dailyJob,
      "reset role",
      "delete from lineup.gig_marks",
      "set local role lineup_job",
      "delete from lineup.gigs",
      "select * from lineup.gig_artists",
    );
    expect(rows).toHaveLength(0);
  });

  it.each([
    "select * from lineup.artist_marks",
    "select * from lineup.gig_marks",
    ADD_MARK,
    ...CHANGE_MARK,
    ADD_PAGE,
    ...CHANGE_PAGE,
    ...MARK_GIG,
    "select * from lineup.diary_gigs",
    "select * from lineup.diary_notes",
    SAVE_DIARY_GIG,
    ...ADD_TO_DIARY,
    ...CHANGE_DIARY,
    "delete from lineup.artists",
  ])("can't run: %s", async (query) => {
    await expect(runAs(dailyJob, query)).rejects.toThrow("permission denied");
  });

  it.each(PRIVATE_TABLES)("can't read %s", async (table) => {
    await expect(runAs(dailyJob, `select * from ${table}`)).rejects.toThrow(
      "permission denied",
    );
  });

  it("can't save the same listing twice", async () => {
    await expect(
      runAs(
        dailyJob,
        `insert into lineup.gigs
          (venue_id, source, source_id, night, title, ticket_url)
          select venue_id, source, source_id, night, title, ticket_url
          from lineup.gigs`,
      ),
    ).rejects.toThrow("gigs_source_source_id_key");
  });

  it.each([
    ["gigs", "ticket_url", "'javascript:alert(1)'"],
    ["gigs", "status", "'sold out'"],
    ["gigs", "price_from", "-1"],
    ["artists", "spotify_id", "'not-an-id'"],
    ["artists", "youtube_url", "'javascript:alert(1)'"],
  ])("can't set %s.%s to %s", async (table, column, value) => {
    await expect(
      runAs(dailyJob, `update lineup.${table} set ${column} = ${value}`),
    ).rejects.toThrow(`${table}_${column}_check`);
  });
});
