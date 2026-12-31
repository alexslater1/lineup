import type { Gig } from "./gigs.ts";

export type Mark = "tick" | "cross" | "heard";
export type GigMark = "interested" | "going";

/** What the calendar can be narrowed down to. */
export type Status = "unjudged" | GigMark;

/** A mark as it's stored, with the ID of the artist or gig it's on. */
export interface SavedMark<M> {
  id: number;
  mark: M;
  markedAt: string;
}

/** Each artist's mark, by ID. An artist with none hasn't been judged yet. */
export type Marks = ReadonlyMap<number, Mark>;

/** Each marked gig's mark, by ID. Always empty for visitors. */
export type GigMarks = ReadonlyMap<number, GigMark>;

const CROSS_MONTHS = 6;

/** The marks that still count, which leaves out crosses that have run out. */
export function currentMarks(
  saved: SavedMark<Mark>[],
  now = new Date(),
): Marks {
  const oldestCross = new Date(now);
  oldestCross.setUTCMonth(oldestCross.getUTCMonth() - CROSS_MONTHS);
  return new Map(
    saved
      .filter(
        ({ mark, markedAt }) =>
          mark !== "cross" || new Date(markedAt) > oldestCross,
      )
      .map(({ id, mark }) => [id, mark]),
  );
}

/**
 * Whether every artist playing is crossed off. A gig marked interested or
 * going never counts as crossed off.
 */
export function isCrossedOff(
  { id, artists }: Gig,
  marks: Marks,
  gigMarks: GigMarks,
): boolean {
  return (
    !gigMarks.has(id) &&
    artists.length > 0 &&
    artists.every((artist) => marks.get(artist.id) === "cross")
  );
}

/** Whether a gig is marked `status`, or has someone not judged yet. */
export function hasStatus(
  { id, artists }: Gig,
  status: Status,
  marks: Marks,
  gigMarks: GigMarks,
): boolean {
  if (status === "unjudged") return artists.some(({ id }) => !marks.has(id));
  return gigMarks.get(id) === status;
}

/**
 * Whether a gig still belongs in the calendar. Once its night has passed, it
 * only does if it was marked going.
 */
export function isCurrent(
  { id, night }: Gig,
  gigMarks: GigMarks,
  tonight: string,
): boolean {
  return night >= tonight || gigMarks.get(id) === "going";
}

/** Whether a gig marked going has passed, so it's waiting for the diary. */
export function isPending(
  { id, night }: Gig,
  gigMarks: GigMarks,
  tonight: string,
): boolean {
  return night < tonight && gigMarks.get(id) === "going";
}
