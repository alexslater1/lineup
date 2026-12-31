import { useEffect, useState } from "react";
import type { DiaryGig } from "../lib/diary.ts";
import { keepLatest } from "../lib/latest.ts";
import { loadDiary } from "./diary.ts";

/**
 * Every gig in the diary, latest first, or null until they've loaded. They load
 * again when the app comes back into view, so that editing one can't undo a
 * change made on another device.
 *
 * The notes are only included for the owner. `owner` can't change while the
 * component is on the page.
 */
export function useDiary(owner: boolean) {
  const [gigs, setGigs] = useState<DiaryGig[] | null>(null);
  const [failed, setFailed] = useState(false);

  const [load] = useState(() =>
    keepLatest(
      () => loadDiary(owner),
      (loaded) => {
        setGigs(loaded);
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

  /** Starts again after a failure, showing that it's loading. */
  function retry() {
    setFailed(false);
    load();
  }

  return { gigs, failed, load, retry };
}
