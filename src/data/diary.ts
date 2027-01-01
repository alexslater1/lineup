import {
  diaryEntry,
  diarySourceId,
  type DiaryEntry,
  type DiaryGig,
  type Review,
} from "../lib/diary.ts";
import { artistsWhoLeft } from "../lib/gigEntry.ts";
import type { Gig, Venue } from "../lib/gigs.ts";
import { matchKey } from "../lib/names.ts";
import { loadPages } from "./pages.ts";
import { supabase } from "./supabase.ts";

const GIG_COLUMNS =
  "id, sourceId:source_id, night, venue, city, title, rating, setlistUrl:setlist_url, artists:diary_artists(seen, ...artists(id, name))";

/**
 * Every gig in the diary, latest first. Only the owner can ask for the notes,
 * as the database refuses the whole request from a visitor.
 */
export function loadDiary(withNotes: boolean): Promise<DiaryGig[]> {
  const columns: string = withNotes
    ? `${GIG_COLUMNS}, ...diary_notes(note)`
    : GIG_COLUMNS;
  return loadPages((first, last) =>
    supabase
      .from("diary_gigs")
      .select(columns)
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
 * alone, as it may have been corrected since. `missed` has the IDs of artists
 * the owner didn't see. False if it couldn't.
 */
export async function addToDiary(
  gig: Gig,
  venue: Venue,
  missed: number[],
): Promise<boolean> {
  const entry = diaryEntry(gig, venue, missed);
  const { data: saved, error } = await supabase
    .from("diary_gigs")
    .select("id")
    .eq("source_id", entry.sourceId);
  if (error) {
    console.error(error);
    return false;
  }
  if (saved.length > 0) return true;

  return (await saveEntry(entry)) !== null;
}

/** Saves an entry and returns its ID, or null if it couldn't. */
async function saveEntry(entry: DiaryEntry): Promise<number | null> {
  const artists = entry.artists.map(({ name, seen }) => ({
    name,
    seen,
    matchName: matchKey(name),
  }));
  const { data: id, error } = await supabase.rpc("save_diary_gig", {
    gig: { ...entry, artists },
  });
  if (error) console.error(error);
  return error ? null : id;
}

/**
 * Adds a past gig with its rating and note, or corrects one that's there.
 * False if any of it couldn't be saved, and then it's safe to try again.
 */
export async function saveDiaryGig(
  entry: DiaryEntry,
  review: Review,
): Promise<boolean> {
  const id = await saveEntry(entry);
  if (id === null) return false;
  return (await removeWhoLeft(id, entry)) && (await saveReview(id, review));
}

/** Takes artists who aren't in the entry off the saved bill. */
async function removeWhoLeft(id: number, entry: DiaryEntry): Promise<boolean> {
  // Saving adds to the bill but takes nobody off. The saved bill is read back,
  // as an earlier try may have got through without its reply arriving.
  const { data: bill, error } = await supabase
    .from("diary_artists")
    .select("...artists(id, name)")
    .eq("gig_id", id)
    .overrideTypes<{ id: number; name: string }[], { merge: false }>();
  if (error) {
    console.error(error);
    return false;
  }
  const left = artistsWhoLeft(
    bill,
    entry.artists.map(({ name }) => name),
  );
  if (left.length === 0) return true;

  const { error: removeError } = await supabase
    .from("diary_artists")
    .delete()
    .eq("gig_id", id)
    .in("artist_id", left);
  if (removeError) console.error(removeError);
  return !removeError;
}

async function saveReview(
  id: number,
  { rating, note }: Review,
): Promise<boolean> {
  const { error: ratingError } = await supabase
    .from("diary_gigs")
    .update({ rating })
    .eq("id", id);
  if (ratingError) {
    console.error(ratingError);
    return false;
  }

  const notes = supabase.from("diary_notes");
  const { error } = note
    ? await notes.upsert({ gig_id: id, note })
    : await notes.delete().eq("gig_id", id);
  if (error) console.error(error);
  return !error;
}

/** Deletes a past gig with its rating and note. False if it couldn't. */
export async function deleteDiaryGig(id: number): Promise<boolean> {
  const { error } = await supabase.from("diary_gigs").delete().eq("id", id);
  if (error) console.error(error);
  return !error;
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
