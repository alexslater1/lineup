import type { Gig, LeftOut, Listings } from "./gig.ts";
import { sharesArtist } from "./sameGig.ts";

// Packages sold beside the gig's own tickets, as separate listings
const TICKET_EXTRA =
  /\bvip\b|\bpremium (?:tickets?|packages?)\b|\bno ticket included\b|\bmulti-day event\b|\b\d day ticket\b/i;

/**
 * A source can list one gig twice, once for each site that sells it, or a
 * matinee and an evening show. Keeps the listing with the most artists. A VIP
 * package is kept only when it's the sole listing for that night.
 */
export function mergeRepeats(gigs: Gig[], leftOut: LeftOut[]): Listings {
  const kept: Gig[] = [];
  const repeats: LeftOut[] = [];
  const bestFirst = gigs.toSorted(
    (a, b) =>
      Number(a.status === "cancelled") - Number(b.status === "cancelled") ||
      Number(TICKET_EXTRA.test(a.title)) - Number(TICKET_EXTRA.test(b.title)) ||
      b.artists.length - a.artists.length ||
      (a.sourceId < b.sourceId ? -1 : 1),
  );
  for (const gig of bestFirst) {
    if (kept.some((other) => isRepeat(gig, other))) {
      const { night, title } = gig;
      const reason = TICKET_EXTRA.test(title) ? "ticket extra" : "listed twice";
      repeats.push({ night, title, reason });
    } else {
      kept.push(gig);
    }
  }
  return {
    gigs: kept.sort((a, b) => a.night.localeCompare(b.night)),
    leftOut: [...leftOut, ...repeats],
  };
}

function isRepeat(a: Gig, b: Gig): boolean {
  return a.night === b.night && sharesArtist(a, b);
}
