import type { Gig, Venue } from "../lib/gigs.ts";
import { loadPages } from "./pages.ts";
import { supabase } from "./supabase.ts";

export async function loadVenues(): Promise<Venue[]> {
  const { data } = await supabase
    .from("venues")
    .select("id, name, listingsUrl:listings_url, listed")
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
        "id, venueId:venue_id, night, startsAt:starts_at, title, genre, priceFrom:price_from, priceTo:price_to, status, movedFrom:moved_from, ticketUrl:ticket_url, listed, artists:gig_artists(...artists(id, name, spotifyId:spotify_id, spotifyIsGuess:spotify_is_guess, youtubeUrl:youtube_url, instagramUrl:instagram_url))",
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
