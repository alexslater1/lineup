import { useCallback, useEffect, useState } from "react";
import { mondayOf, tonight } from "../lib/dates.ts";
import type { Gig, Venue } from "../lib/gigs.ts";
import { loadGigs, loadVenues } from "./gigs.ts";

export interface Listings {
  venues: Venue[];
  gigs: Gig[];
}

/** Every venue, and its gigs from this week on, or null until they've loaded. */
export function useListings() {
  const [listings, setListings] = useState<Listings | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(
    () =>
      Promise.all([loadVenues(), loadGigs(mondayOf(tonight()))]).then(
        ([venues, gigs]) => setListings({ venues, gigs }),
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

  return { listings, failed, retry };
}
