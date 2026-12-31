// The daily job: reads every venue and saves its gigs to DATABASE_URL. Only
// that job should pass --dice, as DICE agreed to one read a day and each
// database keeps its own count.
import postgres from "postgres";
import type { Listings } from "./gig.ts";
import * as dice from "./sources/dice.ts";
import * as ticketmaster from "./sources/ticketmaster.ts";
import { claimDailyRead, type Query, saveGigs, saveVenues } from "./store.ts";
import { type Venue, VENUES } from "./venues.ts";

const apiKey = process.env.TICKETMASTER_API_KEY;
if (!apiKey) throw new Error("TICKETMASTER_API_KEY isn't set");
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL isn't set");
const canReadDice = process.argv.includes("--dice");

const sql = postgres(databaseUrl, { max: 1 });

try {
  await sql.begin((transaction) => saveVenues(queryWith(transaction), VENUES));
  for (const venue of VENUES) {
    try {
      console.log(`${venue.name}: ${await updateVenue(venue)}`);
    } catch (error) {
      // One venue failing shouldn't stop the rest. Its old gigs stay
      console.error(`${venue.name}: not updated. ${error}`);
      process.exitCode = 1;
    }
  }
} finally {
  await sql.end();
}

function queryWith(connection: postgres.ISql): Query {
  return (statement, values) => connection.unsafe(statement, values);
}

async function updateVenue(venue: Venue): Promise<string> {
  const isOnDice = "diceName" in venue;
  if (isOnDice && !canReadDice) return "left for the daily job";
  if (isOnDice && !(await claimDailyRead(queryWith(sql), venue.id))) {
    return "already read today";
  }
  const { gigs, leftOut } = await readVenue(venue);
  await sql.begin((transaction) =>
    saveGigs(
      queryWith(transaction),
      venue.id,
      isOnDice ? "dice" : "ticketmaster",
      gigs,
    ),
  );
  return `${gigs.length} gigs, ${leftOut.length} left out`;
}

async function readVenue(venue: Venue): Promise<Listings> {
  if ("diceName" in venue) {
    const events = await dice.fetchEvents(venue.listingsUrl);
    return dice.readEvents(events, venue.diceName);
  }
  return ticketmaster.readVenue(venue.ticketmasterIds, apiKey!);
}
