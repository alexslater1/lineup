import { loadPages } from "./pages.ts";
import { supabase } from "./supabase.ts";

/** The name of every artist in the calendar, the diary or both. */
export async function loadArtistNames(): Promise<string[]> {
  const artists = await loadPages((first, last) =>
    supabase
      .from("artists")
      .select("name")
      .order("id")
      .range(first, last)
      .overrideTypes<{ name: string }[], { merge: false }>()
      .throwOnError(),
  );
  return artists.map(({ name }) => name);
}
