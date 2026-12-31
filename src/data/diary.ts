import { diaryEntry, diarySourceId, type DiaryGig } from "../lib/diary.ts";
import type { Gig, Venue } from "../lib/gigs.ts";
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

/**
 * Adds a gig from the calendar to the diary. One that's already there is left
 * alone, as it may have been corrected since. False if it couldn't.
 */
export async function addToDiary(gig: Gig, venue: Venue): Promise<boolean> {
  const entry = diaryEntry(gig, venue);
  const { data: saved, error } = await supabase
    .from("diary_gigs")
    .select("id")
    .eq("source_id", entry.sourceId);
  if (error) {
    console.error(error);
    return false;
  }
  if (saved.length > 0) return true;

  const { error: saveError } = await supabase.rpc("save_diary_gig", {
    gig: entry,
  });
  if (saveError) console.error(saveError);
  return !saveError;
}

/**
 * Takes a gig from the calendar back out of the diary, if it's there. False if
 * it couldn't.
 */
export async function removeFromDiary(gigId: number): Promise<boolean> {
  const { error } = await supabase
    .from("diary_gigs")
    .delete()
    .eq("source_id", diarySourceId(gigId));
  if (error) console.error(error);
  return !error;
}
