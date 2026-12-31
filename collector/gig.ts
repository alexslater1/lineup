export type GigStatus = "scheduled" | "rescheduled" | "postponed" | "cancelled";

export interface GigArtist {
  name: string;
  spotifyId: string | null;
  youtubeUrl: string | null;
  instagramUrl: string | null;
}

/** One night at one venue, as a source lists it. */
export interface Gig {
  sourceId: string;
  night: string; // "YYYY-MM-DD"
  startsAt: string | null; // UTC, or null when only the date is known
  isDoorsTime?: boolean; // true when startsAt is when the doors open
  title: string;
  genre: string | null;
  priceFrom: number | null; // pence, with fees
  priceTo: number | null;
  status: GigStatus;
  ticketUrl: string;
  artists: GigArtist[]; // headliner first
  spotifyTrackId: string | null; // by someone on the bill, but not who
}

/** A listing that isn't shown, and why. */
export interface LeftOut {
  night: string | null;
  title: string;
  reason: string;
}

export interface Listings {
  gigs: Gig[];
  leftOut: LeftOut[];
}
