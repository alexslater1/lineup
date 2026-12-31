import type { Gig } from "./gigs.ts";

export type Mark = "tick" | "cross" | "heard";

export interface ArtistMark {
  artistId: number;
  mark: Mark;
  markedAt: string;
}

/** Each artist's mark, by ID. An artist with none hasn't been judged yet. */
export type Marks = ReadonlyMap<number, Mark>;

const CROSS_MONTHS = 6;

/** The marks that still count, which leaves out crosses that have run out. */
export function currentMarks(saved: ArtistMark[], now = new Date()): Marks {
  const oldestCross = new Date(now);
  oldestCross.setUTCMonth(oldestCross.getUTCMonth() - CROSS_MONTHS);
  return new Map(
    saved
      .filter(
        ({ mark, markedAt }) =>
          mark !== "cross" || new Date(markedAt) > oldestCross,
      )
      .map(({ artistId, mark }) => [artistId, mark]),
  );
}

/** Whether every artist playing is crossed off. */
export function isCrossedOff({ artists }: Gig, marks: Marks): boolean {
  return (
    artists.length > 0 && artists.every(({ id }) => marks.get(id) === "cross")
  );
}

/** Whether anyone playing hasn't been judged yet. */
export function hasUnjudged({ artists }: Gig, marks: Marks): boolean {
  return artists.some(({ id }) => !marks.has(id));
}
