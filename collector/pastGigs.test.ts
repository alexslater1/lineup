import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { createTestDatabase } from "../db/testDatabase.ts";
import {
  type Bill,
  countDifferentDates,
  csvDates,
  importPastGigs,
} from "./pastGigs.ts";
import type { Query } from "./store.ts";

const CLUB_NIGHT: Bill = {
  key: "2019-03-01|Pale Kites",
  date: "2019-03-01",
  venue: "The Old Granary",
  city: "Leeds",
  title: null,
  acts: [{ name: "The Tin Harbour" }, { name: "Pale Kites" }],
  foundOn: { url: "https://example.com/setlist/1" },
};
const FESTIVAL: Bill = {
  key: "2019-07-06|Mill Field",
  date: "2019-07-06",
  venue: "Mill Field",
  city: "Ripon",
  title: "Mill Field Festival",
  acts: [{ name: "Tin Harbour" }],
  foundOn: null,
};

let db: PGlite;
let query: Query;

beforeEach(async () => {
  db = await createTestDatabase();
  query = async (statement, values) => (await db.query(statement, values)).rows;
});

function diary() {
  return query(
    `select night::text, venue, city, title, setlist_url,
        (select array_agg(name order by position)
          from lineup.diary_artists join lineup.artists on artists.id = artist_id
          where gig_id = diary_gigs.id) as bill
      from lineup.diary_gigs order by night`,
  );
}

describe("importing past gigs", () => {
  it("adds each gig with its headliner first", async () => {
    const counts = await importPastGigs(query, [CLUB_NIGHT, FESTIVAL]);

    expect(counts).toEqual({ added: 2, alreadyThere: 0, missing: 0 });
    expect(await diary()).toEqual([
      {
        night: "2019-03-01",
        venue: "The Old Granary",
        city: "Leeds",
        title: null,
        setlist_url: "https://example.com/setlist/1",
        bill: ["Pale Kites", "The Tin Harbour"],
      },
      {
        night: "2019-07-06",
        venue: "Mill Field",
        city: "Ripon",
        title: "Mill Field Festival",
        setlist_url: null,
        bill: ["The Tin Harbour"],
      },
    ]);
  });

  it("adds nothing the second time, and keeps corrections", async () => {
    await importPastGigs(query, [CLUB_NIGHT, FESTIVAL]);
    await query(
      `update lineup.diary_gigs set night = '2019-03-02', venue = 'The New Granary'
        where venue = 'The Old Granary'`,
    );
    await query("delete from lineup.diary_artists where position = 2");
    const corrected = await diary();

    const counts = await importPastGigs(query, [CLUB_NIGHT, FESTIVAL]);

    expect(counts).toEqual({ added: 0, alreadyThere: 2, missing: 0 });
    expect(await diary()).toEqual(corrected);
  });

  it("leaves out a deleted gig until asked to restore it", async () => {
    await importPastGigs(query, [CLUB_NIGHT, FESTIVAL]);
    await query("delete from lineup.diary_gigs where title is null");

    expect(await importPastGigs(query, [CLUB_NIGHT, FESTIVAL])).toEqual({
      added: 0,
      alreadyThere: 1,
      missing: 1,
    });
    expect(await diary()).toHaveLength(1);

    expect(await importPastGigs(query, [CLUB_NIGHT, FESTIVAL], true)).toEqual({
      added: 1,
      alreadyThere: 1,
      missing: 0,
    });
    expect(await diary()).toHaveLength(2);
  });

  it("goes ahead when the diary only has gigs from elsewhere", async () => {
    await query(
      `insert into lineup.diary_gigs (source_id, night, venue)
        values ('d1', '2020-01-01', 'The Boiler Room')`,
    );

    const counts = await importPastGigs(query, [CLUB_NIGHT]);

    expect(counts).toEqual({ added: 1, alreadyThere: 0, missing: 0 });
  });
});

describe("comparing the files' dates", () => {
  it("reads the dates and skips the heading", () => {
    const csv =
      'date,artist,note\r\n2019-03-01,Pale Kites,"loud, late"\r\n2019-07-06,Tin Harbour,\r\n';
    expect(csvDates(csv)).toEqual(["2019-03-01", "2019-07-06"]);
  });

  it("counts dates missing from either side", () => {
    expect(
      countDifferentDates(
        ["2019-03-01", "2019-07-06"],
        ["2019-03-01", "2019-08-01"],
      ),
    ).toBe(2);
  });

  it("matches two gigs on one date to two rows", () => {
    const twice = ["2019-03-01", "2019-03-01"];
    expect(countDifferentDates(twice, twice)).toBe(0);
    expect(countDifferentDates(twice, ["2019-03-01"])).toBe(1);
  });
});
