import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

const MIGRATIONS = new URL("./migrations/", import.meta.url);

// The parts of Supabase the migrations and access rules rely on
const SUPABASE = `
  create role anon;
  create role authenticated;
  create schema auth;
  grant usage on schema auth to anon, authenticated;
  create function auth.jwt() returns jsonb language sql stable as
    $$ select current_setting('request.jwt.claims', true)::jsonb $$;
`;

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

const db = new PGlite();

beforeAll(async () => {
  await db.exec(SUPABASE);
  // dbmate makes the schema and this table before it runs the first migration
  await db.exec(`
    create schema lineup;
    create table lineup.schema_migrations (version varchar primary key);
  `);
  for (const file of readdirSync(MIGRATIONS).sort()) {
    await db.exec(readFileSync(new URL(file, MIGRATIONS), "utf8"));
  }
  await db.exec(`
    insert into lineup.venues (id, name, listings_url)
      values ('boiler-room', 'The Boiler Room', 'https://example.com/gigs');
    insert into lineup.gigs
      (venue_id, source, source_id, night, title, ticket_url)
      values ('boiler-room', 'dice', 'a1', '2027-03-05', 'Mara Quill',
        'https://example.com/tickets');
    insert into lineup.artists (name, match_name)
      values ('Mara Quill', 'maraquill'), ('Static Orchard', 'staticorchard');
    insert into lineup.gig_artists (gig_id, artist_id, position)
      values (1, 1, 1);
    insert into lineup.artist_marks (artist_id, mark) values (1, 'tick');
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

const TABLES = ["venues", "gigs", "artists", "gig_artists", "artist_marks"];
const PRIVATE_TABLES = ["lineup.schema_migrations", "other_app.diary"];

const ADD_MARK =
  "insert into lineup.artist_marks (artist_id, mark) values (2, 'cross')";
const CHANGE_MARK = [
  "update lineup.artist_marks set mark = 'heard'",
  "delete from lineup.artist_marks",
];
const CHANGE_LISTINGS = [
  "insert into lineup.venues (id, name, listings_url) values ('attic', 'The Attic', 'https://example.com')",
  "update lineup.venues set last_read_at = now()",
  "insert into lineup.gigs (venue_id, source, source_id, night, title, ticket_url) values ('boiler-room', 'dice', 'a2', '2027-03-06', 'Static Orchard', 'https://example.com')",
  "update lineup.gigs set night = '2027-03-07', moved_from = '2027-03-05'",
  "delete from lineup.gigs",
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

  it.each(PRIVATE_TABLES)("can't read %s", async (table) => {
    await expect(runAs(visitor, `select * from ${table}`)).rejects.toThrow(
      "permission denied",
    );
  });
});

describe("an account without the owner mark", () => {
  it("can't mark an artist", async () => {
    await expect(runAs(otherAccount, ADD_MARK)).rejects.toThrow(
      "row-level security",
    );
  });

  // Postgres hides the rows instead of refusing the query
  it.each(CHANGE_MARK)("changes nothing with: %s", async (query) => {
    expect((await runAs(otherAccount, query)).affectedRows).toBe(0);
  });
});

describe("the owner", () => {
  it.each([ADD_MARK, ...CHANGE_MARK])("can run: %s", async (query) => {
    expect((await runAs(owner, query)).affectedRows).toBe(1);
  });

  it.each(CHANGE_LISTINGS)("can't run: %s", async (query) => {
    await expect(runAs(owner, query)).rejects.toThrow("permission denied");
  });

  it("can't use a mark that doesn't exist", async () => {
    await expect(
      runAs(owner, "update lineup.artist_marks set mark = 'maybe'"),
    ).rejects.toThrow("artist_marks_mark_check");
  });
});

describe("the daily job", () => {
  it.each(CHANGE_LISTINGS)("can run: %s", async (query) => {
    expect((await runAs(dailyJob, query)).affectedRows).toBe(1);
  });

  it("takes a gig's line-up away with the gig", async () => {
    const { rows } = await runAs(
      dailyJob,
      "delete from lineup.gigs",
      "select * from lineup.gig_artists",
    );
    expect(rows).toHaveLength(0);
  });

  it.each([
    "select * from lineup.artist_marks",
    ADD_MARK,
    ...CHANGE_MARK,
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
