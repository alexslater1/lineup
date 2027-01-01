import type { DiaryGig } from "./diary.ts";
import { matchKey } from "./names.ts";

/** How many gigs an artist played, or a venue held. */
export interface Tally {
  name: string;
  city: string | null; // only for a venue
  gigs: number;
}

export interface TopTallies {
  top: Tally[];
  /** How many more there are below these. */
  more: number;
}

export interface YearCount {
  year: number;
  gigs: number;
}

export type RatedGig = DiaryGig & { rating: number };

const TOP = 10;
/** The most that can be added to the top 10 for tying with the last of it. */
const EXTRA_TIES = 5;

/** Every artist the owner has seen, by how many times. */
export function artistTallies(gigs: DiaryGig[]): Tally[] {
  const byId = new Map<number, Tally>();
  for (const { id, name, seen } of gigs.flatMap(({ artists }) => artists)) {
    if (!seen) continue;
    const tally = byId.get(id);
    if (tally) tally.gigs++;
    else byId.set(id, { name, city: null, gigs: 1 });
  }
  return mostFirst([...byId.values()]);
}

/**
 * Every venue in the diary, most visited first. `gigs` has the latest first, so
 * a venue spelled two ways is shown as it was last written.
 *
 * Venues with the same name in different cities are kept apart. A gig with no
 * city joins the only venue of that name, or stays apart if there are several.
 */
export function venueTallies(gigs: DiaryGig[]): Tally[] {
  const byName = Map.groupBy(gigs, ({ venue }) => matchKey(venue));
  const tallies = [...byName.values()].flatMap((sameName) => {
    const byCity = Map.groupBy(sameName, ({ city }) => matchKey(city ?? ""));
    const cities = [...byCity.keys()].filter(Boolean);
    const venues = cities.length > 1 ? [...byCity.values()] : [sameName];
    return venues.map((visits) => ({
      name: visits[0].venue,
      city: visits.find(({ city }) => city)?.city ?? null,
      gigs: visits.length,
    }));
  });
  return mostFirst(tallies);
}

function mostFirst(tallies: Tally[]): Tally[] {
  return tallies.sort(
    (a, b) => b.gigs - a.gigs || a.name.localeCompare(b.name, "en-GB"),
  );
}

/**
 * The top 10, with any others that tie with the last of them unless that would
 * make the list much longer.
 */
export function topTallies(tallies: Tally[]): TopTallies {
  const last = tallies.slice(0, TOP).at(-1);
  const withTies = tallies.filter(({ gigs }) => last && gigs >= last.gigs);
  const top =
    withTies.length <= TOP + EXTRA_TIES ? withTies : tallies.slice(0, TOP);
  return { top, more: tallies.length - top.length };
}

/** The 10 highest-rated gigs, best first. `gigs` has the latest first, and so do ties. */
export function topRated(gigs: DiaryGig[]): RatedGig[] {
  return gigs
    .filter((gig): gig is RatedGig => gig.rating !== null)
    .sort((a, b) => b.rating - a.rating)
    .slice(0, TOP);
}

/** Gigs in each year from the first to the latest, including years with none. */
export function gigsPerYear(gigs: DiaryGig[]): YearCount[] {
  const years = gigs.map(({ night }) => Number(night.slice(0, 4)));
  const first = Math.min(...years);
  const length = Math.max(...years) - first + 1;
  return Array.from({ length }, (_, i) => ({
    year: first + i,
    gigs: years.filter((year) => year === first + i).length,
  }));
}
