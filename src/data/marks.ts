import type { GigMark, Mark, SavedMark } from "../lib/marks.ts";
import { loadPages } from "./pages.ts";
import { supabase } from "./supabase.ts";

/** The tables of marks, with the marks each one holds. */
export interface MarkTables {
  artist_marks: Mark;
  gig_marks: GigMark;
}

const ID_COLUMN = {
  artist_marks: "artist_id",
  gig_marks: "gig_id",
};

export function loadMarks<T extends keyof MarkTables>(
  table: T,
): Promise<SavedMark<MarkTables[T]>[]> {
  const idColumn: string = ID_COLUMN[table];
  return loadPages((first, last) =>
    supabase
      .from(table)
      .select(`id:${idColumn}, mark, markedAt:marked_at`)
      .order(idColumn)
      .range(first, last)
      .overrideTypes<SavedMark<MarkTables[T]>[], { merge: false }>()
      .throwOnError(),
  );
}

/**
 * Saves the mark on an artist or gig, or removes it if `mark` is null. Returns
 * a message if it couldn't.
 */
export async function saveMark<T extends keyof MarkTables>(
  table: T,
  id: number,
  mark: MarkTables[T] | null,
): Promise<string | null> {
  const idColumn: string = ID_COLUMN[table];
  const { error } = mark
    ? await supabase.from(table).upsert({
        [idColumn]: id,
        mark,
        // Sent each time, so crossing someone off again starts a new six months
        marked_at: new Date().toISOString(),
      })
    : await supabase.from(table).delete().eq(idColumn, id);
  if (!error) return null;
  console.error(error);
  return "Couldn't save that. Check your connection and try again.";
}
