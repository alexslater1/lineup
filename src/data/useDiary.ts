import { useCallback, useEffect, useState } from "react";
import type { DiaryGig } from "../lib/diary.ts";
import { loadDiary } from "./diary.ts";

/**
 * Every gig in the diary, latest first, or null until they've loaded. The notes
 * are only included for the owner.
 */
export function useDiary(owner: boolean) {
  const [gigs, setGigs] = useState<DiaryGig[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(
    () =>
      loadDiary(owner).then(
        (gigs) => {
          setGigs(gigs);
          setFailed(false);
        },
        (error) => {
          console.error(error);
          setFailed(true);
        },
      ),
    [owner],
  );

  useEffect(() => {
    load();
  }, [load]);

  /** Starts again after a failure, showing that it's loading. */
  function retry() {
    setFailed(false);
    load();
  }

  return { gigs, failed, load, retry };
}
