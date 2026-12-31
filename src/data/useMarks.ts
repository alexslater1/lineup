import { useEffect, useState } from "react";
import { keepLatest } from "../lib/latest.ts";
import type { ArtistMark, Mark } from "../lib/marks.ts";
import { loadMarks, saveMark } from "./marks.ts";

/**
 * The saved artist marks, or null until they've loaded. They load again when
 * the app comes back into view, in case another device changed them.
 */
export function useMarks() {
  const [marks, setMarks] = useState<ArtistMark[] | null>(null);
  const [failed, setFailed] = useState(false);

  const [load] = useState(() =>
    keepLatest(
      loadMarks,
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

  /** Changes an artist's mark, or returns a message saying why it couldn't. */
  async function changeMark(
    artistId: number,
    mark: Mark | null,
  ): Promise<string | null> {
    const problem = await saveMark(artistId, mark);
    if (problem) return problem;
    setMarks((current) => {
      const others = (current ?? []).filter((m) => m.artistId !== artistId);
      if (!mark) return others;
      return [
        ...others,
        { artistId, mark, markedAt: new Date().toISOString() },
      ];
    });
    // A load that began before the save could still bring back the old mark
    load();
    return null;
  }

  return { marks, failed, load, changeMark };
}
