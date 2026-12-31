import { matchKey } from "../src/lib/names.ts";

/** What tells two listings at one venue apart. */
interface Show {
  night: string;
  startsAt: string | Date | null;
  isDoorsTime?: boolean;
  title: string;
  artists: { name: string }[];
}

// Sources can give one gig different times, but this far apart they're an
// early and a late show
const MOST_HOURS_APART = 3;
// When one gives the doors and the other the start
const MOST_HOURS_AFTER_DOORS = 4;

/** Whether two listings at one venue are for the same gig. */
export function isSameGig(a: Show, b: Show): boolean {
  if (a.night !== b.night) return false;
  const mostApart =
    Boolean(a.isDoorsTime) === Boolean(b.isDoorsTime)
      ? MOST_HOURS_APART
      : MOST_HOURS_AFTER_DOORS;
  if ((hoursApart(a, b) ?? 0) > mostApart) return false;
  return (
    matchKey(a.title) === matchKey(b.title) ||
    sharesArtist(a, b) ||
    isBilledIn(a, b) ||
    isBilledIn(b, a)
  );
}

/** Null when either start isn't known. */
function hoursApart(a: Show, b: Show): number | null {
  if (!a.startsAt || !b.startsAt) return null;
  const apart = new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
  return Math.abs(apart) / 3_600_000;
}

/** Whether anyone is on both bills. */
export function sharesArtist(a: Show, b: Show): boolean {
  const names = new Set(a.artists.map(({ name }) => matchKey(name)));
  return b.artists.some(({ name }) => names.has(matchKey(name)));
}

/**
 * Whether `a` names an artist from `b` somewhere in its title. Only counts when
 * the title has all of its own artists too, as they may have been misread from
 * it or cut short: "Night Owls presents Pale Kites & The Moths".
 */
function isBilledIn(a: Show, b: Show): boolean {
  const title = ` ${wordsOf(a.title)} `;
  const isInTitle = ({ name }: { name: string }) =>
    title.includes(` ${wordsOf(name)} `);
  return a.artists.every(isInTitle) && b.artists.some(isInTitle);
}

/** A name's words, without case, accents, punctuation or a "The" at the start. */
function wordsOf(name: string): string {
  const words = name
    .toLowerCase()
    .replaceAll("&", " and ")
    .normalize("NFKD")
    .replace(/\p{M}|['’]/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/^the /, "");
  return words || name; // some are only punctuation
}

/**
 * Pairs each listing with the saved gig it's for, closest starts first. Neither
 * is used twice. When a start isn't known, they're paired only if nothing else
 * fits either of them, so that two gigs in one night can't swap.
 */
export function pairGigs<Listing extends Show, Saved extends Show>(
  listings: Listing[],
  savedGigs: Saved[],
): Map<Listing, Saved> {
  const matches = listings.flatMap((listing) =>
    savedGigs
      .filter((saved) => isSameGig(listing, saved))
      .map((saved) => ({ listing, saved, apart: hoursApart(listing, saved) })),
  );
  const clear = matches.filter(
    (match) =>
      match.apart !== null ||
      !matches.some(
        (other) =>
          other !== match &&
          (other.listing === match.listing || other.saved === match.saved),
      ),
  );

  const pairs = new Map<Listing, Saved>();
  const used = new Set<Saved>();
  for (const { listing, saved } of clear.sort(
    (a, b) => (a.apart ?? 0) - (b.apart ?? 0),
  )) {
    if (pairs.has(listing) || used.has(saved)) continue;
    pairs.set(listing, saved);
    used.add(saved);
  }
  return pairs;
}
