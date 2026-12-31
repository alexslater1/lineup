import type { DiaryGig } from "../lib/diary.ts";
import { loadPages } from "./pages.ts";
import { supabase } from "./supabase.ts";

/** Every gig in the diary, latest first. */
export function loadDiary(): Promise<DiaryGig[]> {
  return loadPages((first, last) =>
    supabase
      .from("diary_gigs")
      .select(
        "id, night, venue, city, title, rating, setlistUrl:setlist_url, artists:diary_artists(...artists(id, name))",
      )
      .order("night", { ascending: false })
      .order("id", { ascending: false })
      .order("position", { referencedTable: "artists" })
      .range(first, last)
      .overrideTypes<DiaryGig[], { merge: false }>()
      .throwOnError(),
  );
}
