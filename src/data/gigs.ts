import { artistsWhoLeft, type GigEntry } from "../lib/gigEntry.ts";
import type { Artist, Gig, Venue } from "../lib/gigs.ts";
import { matchKey } from "../lib/names.ts";
import { loadPages } from "./pages.ts";
import { supabase } from "./supabase.ts";

export async function loadVenues(): Promise<Venue[]> {
  const { data } = await supabase
    .from("venues")
    .select(
      "id, name, listingsUrl:listings_url, listed, collected, lastReadAt:last_read_at",
    )
    .overrideTypes<Venue[], { merge: false }>()
    .throwOnError();
  return data;
}

/**
 * Every upcoming gig, in date order. The owner also gets the past ones that
 * have been kept for their mark.
 */
export function loadGigs(): Promise<Gig[]> {
  return loadPages((from, to) =>
    supabase
      .from("gigs")
      .select(
        "id, venueId:venue_id, source, sourceId:source_id, night, startsAt:starts_at, title, genre, priceFrom:price_from, priceTo:price_to, status, movedFrom:moved_from, ticketUrl:ticket_url, listed, artists:gig_artists(...artists(id, name, spotifyId:spotify_id, spotifyIsGuess:spotify_is_guess, chosenPage:artist_pages(spotifyId:spotify_id), youtubeUrl:youtube_url, instagramUrl:instagram_url))",
      )
      .order("night")
      .order("starts_at")
      .order("id")
      .order("position", { referencedTable: "artists" })
      .range(from, to)
      .overrideTypes<Gig[], { merge: false }>()
      .throwOnError(),
  );
}

/**
 * Saves a gig added by hand and returns its ID, or null if it couldn't.
 * `before` is who was on the bill, so that anyone who has left it is removed.
 */
export async function saveGig(
  entry: GigEntry,
  before: Artist[],
): Promise<number | null> {
  const artists = entry.artists.map((name) => ({
    name,
    matchName: matchKey(name),
  }));
  const { data: id, error } = await supabase.rpc("save_gig", {
    gig: { ...entry, artists },
  });
  if (error) {
    console.error(error);
    return null;
  }
  const left = artistsWhoLeft(before, entry.artists);
  if (left.length === 0) return id;

  const { error: removeError } = await supabase
    .from("gig_artists")
    .delete()
    .eq("gig_id", id)
    .in("artist_id", left);
  if (!removeError) return id;
  console.error(removeError);
  return null;
}

/** Deletes a gig added by hand, and its mark. False if it couldn't. */
export async function deleteGig(id: number): Promise<boolean> {
  // The mark goes first, as the database won't delete a marked gig
  const { error: markError } = await supabase
    .from("gig_marks")
    .delete()
    .eq("gig_id", id);
  if (markError) {
    console.error(markError);
    return false;
  }
  const { error } = await supabase.from("gigs").delete().eq("id", id);
  if (error) console.error(error);
  return !error;
}
