import type { ChosenPage } from "../lib/gigs.ts";
import { supabase } from "./supabase.ts";

/**
 * Saves the Spotify page chosen for an artist, or goes back to the one found
 * for them if `page` is null. False if it couldn't.
 */
export async function saveChosenPage(
  artistId: number,
  page: ChosenPage | null,
): Promise<boolean> {
  const { error } = page
    ? await supabase
        .from("artist_pages")
        .upsert({ artist_id: artistId, spotify_id: page.spotifyId })
    : await supabase.from("artist_pages").delete().eq("artist_id", artistId);
  if (error) console.error(error);
  return !error;
}
