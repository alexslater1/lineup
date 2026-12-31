import type { ArtistMark, Mark } from "../lib/marks.ts";
import { loadPages } from "./pages.ts";
import { supabase } from "./supabase.ts";

export function loadMarks(): Promise<ArtistMark[]> {
  return loadPages((first, last) =>
    supabase
      .from("artist_marks")
      .select("artistId:artist_id, mark, markedAt:marked_at")
      .order("artist_id")
      .range(first, last)
      .overrideTypes<ArtistMark[], { merge: false }>()
      .throwOnError(),
  );
}

/**
 * Saves an artist's mark, or removes it if `mark` is null. Returns a message
 * if it couldn't.
 */
export async function saveMark(
  artistId: number,
  mark: Mark | null,
): Promise<string | null> {
  const table = supabase.from("artist_marks");
  const { error } = mark
    ? await table.upsert({
        artist_id: artistId,
        mark,
        // Sent each time, so crossing someone off again starts a new six months
        marked_at: new Date().toISOString(),
      })
    : await table.delete().eq("artist_id", artistId);
  if (!error) return null;
  console.error(error);
  return "Couldn't save that. Check your connection and try again.";
}
