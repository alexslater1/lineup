import { withAddress, withMissed, withNames } from "../lib/export.ts";
import { BY_HAND } from "../lib/gigEntry.ts";
import type { GigMark, Mark } from "../lib/marks.ts";
import { loadDiary } from "./diary.ts";
import { loadPages } from "./pages.ts";
import { supabase } from "./supabase.ts";

interface ArtistMark {
  artistId: number;
  artist: string;
  mark: Mark;
  markedAt: string;
}

interface ChosenPage {
  artistId: number;
  artist: string;
  spotifyId: string | null;
}

interface MarkedGig {
  id: number;
  night: string;
  venue: string;
  mark: GigMark;
  markedAt: string;
  artists: { name: string }[];
}

interface GigByHand {
  id: number;
  night: string;
  startsAt: string | null;
  venue: string;
  title: string;
  priceInPence: number | null;
  ticketUrl: string | null;
  artists: { name: string }[];
}

/**
 * Everything the owner has entered, as JSON. It's read again each time, and
 * throws if any part can't be, rather than leaving that part out.
 */
export async function loadExport(): Promise<string> {
  const [artistMarks, gigMarks, spotifyPages, gigsAddedByHand, diary] =
    await Promise.all([
      loadArtistMarks(),
      loadMarkedGigs(),
      loadChosenPages(),
      loadGigsByHand(),
      loadDiary(true),
    ]);
  return JSON.stringify(
    {
      artistMarks,
      gigMarks: gigMarks.map(withNames),
      spotifyPages: spotifyPages.map(withAddress),
      gigsAddedByHand: gigsAddedByHand.map(withNames),
      diary: diary.map(withMissed),
    },
    null,
    2,
  );
}

/** Every artist mark, including crosses that have run out. */
function loadArtistMarks(): Promise<ArtistMark[]> {
  return loadPages((first, last) =>
    supabase
      .from("artist_marks")
      .select(
        "artistId:artist_id, ...artists(artist:name), mark, markedAt:marked_at",
      )
      .order("artist_id")
      .range(first, last)
      .overrideTypes<ArtistMark[], { merge: false }>()
      .throwOnError(),
  );
}

function loadChosenPages(): Promise<ChosenPage[]> {
  return loadPages((first, last) =>
    supabase
      .from("artist_pages")
      .select(
        "artistId:artist_id, ...artists(artist:name), spotifyId:spotify_id",
      )
      .order("artist_id")
      .range(first, last)
      .overrideTypes<ChosenPage[], { merge: false }>()
      .throwOnError(),
  );
}

/**
 * Every marked gig, with only its night, venue and artists, as Ticketmaster's
 * details can't be kept after the date.
 */
function loadMarkedGigs(): Promise<MarkedGig[]> {
  return loadPages((first, last) =>
    supabase
      .from("gigs")
      .select(
        "id, night, ...venues(venue:name), ...gig_marks!inner(mark, markedAt:marked_at), artists:gig_artists(...artists(name))",
      )
      .order("night")
      .order("id")
      .order("position", { referencedTable: "artists" })
      .range(first, last)
      .overrideTypes<MarkedGig[], { merge: false }>()
      .throwOnError(),
  );
}

function loadGigsByHand(): Promise<GigByHand[]> {
  return loadPages((first, last) =>
    supabase
      .from("gigs")
      .select(
        "id, night, startsAt:starts_at, ...venues(venue:name), title, priceInPence:price_from, ticketUrl:ticket_url, artists:gig_artists(...artists(name))",
      )
      .eq("source", BY_HAND)
      .order("night")
      .order("id")
      .order("position", { referencedTable: "artists" })
      .range(first, last)
      .overrideTypes<GigByHand[], { merge: false }>()
      .throwOnError(),
  );
}
