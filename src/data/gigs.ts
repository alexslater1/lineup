import type { Gig, Venue } from "../lib/gigs.ts";
import { supabase } from "./supabase.ts";

// The most rows Supabase returns at once
const PAGE_SIZE = 1000;

export async function loadVenues(): Promise<Venue[]> {
  const { data } = await supabase
    .from("venues")
    .select("id, name, listingsUrl:listings_url")
    .overrideTypes<Venue[], { merge: false }>()
    .throwOnError();
  return data;
}

/** Every gig from the night of `first` onwards, in date order. */
export async function loadGigs(first: string): Promise<Gig[]> {
  const gigs: Gig[] = [];
  for (;;) {
    const { data } = await supabase
      .from("gigs")
      .select(
        "id, venueId:venue_id, night, startsAt:starts_at, title, genre, priceFrom:price_from, priceTo:price_to, status, movedFrom:moved_from, ticketUrl:ticket_url, artists:gig_artists(...artists(id, name, spotifyId:spotify_id, spotifyIsGuess:spotify_is_guess, youtubeUrl:youtube_url, instagramUrl:instagram_url))",
      )
      .gte("night", first)
      .order("night")
      .order("starts_at")
      .order("id")
      .order("position", { referencedTable: "artists" })
      .range(gigs.length, gigs.length + PAGE_SIZE - 1)
      .overrideTypes<Gig[], { merge: false }>()
      .throwOnError();
    gigs.push(...data);
    if (data.length < PAGE_SIZE) return gigs;
  }
}
