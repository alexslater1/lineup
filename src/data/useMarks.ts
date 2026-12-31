import { useEffect, useState } from "react";
import { keepLatest } from "../lib/latest.ts";
import type { SavedMark } from "../lib/marks.ts";
import { loadMarks, saveMark, type MarkTables } from "./marks.ts";

/**
 * The saved marks in a table, or null until they've loaded. They load again
 * when the app comes back into view, in case another device changed them.
 *
 * `readable` is false for a visitor to private marks, who gets an empty list.
 * It can't change while the component is on the page.
 */
export function useMarks<T extends keyof MarkTables>(
  table: T,
  readable = true,
) {
  const [marks, setMarks] = useState<SavedMark<MarkTables[T]>[] | null>(null);
  const [failed, setFailed] = useState(false);

  const [load] = useState(() =>
    keepLatest(
      () => (readable ? loadMarks(table) : Promise.resolve([])),
      (loaded) => {
        setMarks(loaded);
        setFailed(false);
      },
      (error) => {
        console.error(error);
        setFailed(true);
      },
    ),
  );

  useEffect(() => {
    const loadIfVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    load();
    document.addEventListener("visibilitychange", loadIfVisible);
    return () =>
      document.removeEventListener("visibilitychange", loadIfVisible);
  }, [load]);

  /** Changes a mark, or returns a message saying why it couldn't. */
  async function changeMark(
    id: number,
    mark: MarkTables[T] | null,
  ): Promise<string | null> {
    const problem = await saveMark(table, id, mark);
    if (problem) return problem;
    setMarks((current) => {
      const others = (current ?? []).filter((m) => m.id !== id);
      if (!mark) return others;
      return [...others, { id, mark, markedAt: new Date().toISOString() }];
    });
    // A load that began before the save could still bring back the old mark
    load();
    return null;
  }

  return { marks, failed, load, changeMark };
}
