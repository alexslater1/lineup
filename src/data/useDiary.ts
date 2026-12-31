import { useCallback, useEffect, useState } from "react";
import type { DiaryGig } from "../lib/diary.ts";
import { loadDiary } from "./diary.ts";

/** Every gig in the diary, latest first, or null until they've loaded. */
export function useDiary() {
  const [gigs, setGigs] = useState<DiaryGig[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(
    () =>
      loadDiary().then(
        (gigs) => {
          setGigs(gigs);
          setFailed(false);
        },
        (error) => {
          console.error(error);
          setFailed(true);
        },
      ),
    [],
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
