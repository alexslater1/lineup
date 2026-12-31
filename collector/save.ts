// The daily job: reads every venue, saves its gigs to DATABASE_URL and looks up
// new artists on Spotify. Only that job should pass --dice, as DICE agreed to
// one read a day and each database keeps its own count.
import postgres from "postgres";
import type { Gig, Listings } from "./gig.ts";
import { matchKey } from "../src/lib/names.ts";
import * as dice from "./sources/dice.ts";
import * as ticketmaster from "./sources/ticketmaster.ts";
import { findArtist, logIn } from "./spotify.ts";
import {
  claimDailyRead,
  type Query,
  saveArtistPage,
  saveGigs,
  saveVenues,
  uncheckedArtists,
} from "./store.ts";
import { type Venue, VENUES } from "./venues.ts";

// Spotify's limit isn't known. Any artists left over wait for the next run
const LOOKUPS_PER_RUN = 300;

const apiKey = setting("TICKETMASTER_API_KEY");
const databaseUrl = setting("DATABASE_URL");
const spotifyClientId = setting("SPOTIFY_CLIENT_ID");
const spotifyClientSecret = setting("SPOTIFY_CLIENT_SECRET");
const canReadDice = process.argv.includes("--dice");

const sql = postgres(databaseUrl, { max: 1 });
const venuesRead: string[] = [];
const trackIds = new Map<string, string>(); // by the artist's match name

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
  await lookUpArtists();
} finally {
  await sql.end();
}

function setting(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} isn't set`);
  return value;
}

function queryWith(connection: postgres.ISql): Query {
  return (statement, values) => connection.unsafe(statement, values);
}

async function updateVenue(venue: Venue): Promise<string> {
  const isOnDice = "diceName" in venue;
  if (isOnDice && !canReadDice) return "left for the daily job";
  // DICE and The List agreed to one read a day, and venues' own sites get
  // the same
  const isOnTicketmaster = "ticketmasterIds" in venue;
  if (!isOnTicketmaster && !(await claimDailyRead(queryWith(sql), venue.id))) {
    return "already read today";
  }
  const { gigs, leftOut } = await readVenue(venue);
  await sql.begin((transaction) =>
    saveGigs(queryWith(transaction), venue.id, sourceOf(venue), gigs),
  );
  venuesRead.push(venue.id);
  gigs.forEach(noteTrack);
  return `${gigs.length} gigs, ${leftOut.length} left out`;
}

function sourceOf(venue: Venue): string {
  if ("diceName" in venue) return "dice";
  if ("ticketmasterIds" in venue) return "ticketmaster";
  return venue.source ?? venue.id;
}

async function readVenue(venue: Venue): Promise<Listings> {
  if ("diceName" in venue) {
    const events = await dice.fetchEvents(venue.listingsUrl);
    return dice.readEvents(events, venue.diceName);
  }
  if ("readSite" in venue) return venue.readSite();
  return ticketmaster.readVenue(venue.ticketmasterIds, apiKey);
}

function noteTrack({ spotifyTrackId, artists }: Gig): void {
  if (!spotifyTrackId) return;
  for (const { name } of artists) trackIds.set(matchKey(name), spotifyTrackId);
}

async function lookUpArtists(): Promise<void> {
  const query = queryWith(sql);
  // Each artist is looked up once, so those at a venue that wasn't read wait
  // for a run that has their tracks
  const artists = await uncheckedArtists(query, venuesRead, LOOKUPS_PER_RUN);
  if (artists.length === 0) return;

  const token = await logIn(spotifyClientId, spotifyClientSecret);
  let found = 0;
  for (const { name, match_name } of artists) {
    const page = await findArtist(token, name, trackIds.get(match_name));
    await saveArtistPage(query, match_name, page);
    if (page) found++;
  }
  console.log(`Spotify: found ${found} of ${artists.length} artists`);
}
