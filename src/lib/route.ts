import { mondayOf } from "./dates.ts";

/** The Monday of the week in an address's hash, or null if it has none. */
export function parseWeek(hash: string): string | null {
  const day = hash.match(/^#\/week\/(\d{4}-\d{2}-\d{2})(\/|$)/)?.[1];
  if (!day || Number.isNaN(Date.parse(day))) return null;
  return mondayOf(day);
}

/** The hash for the week starting on `monday`. */
export function weekHash(monday: string): string {
  return `#/week/${monday}`;
}

/** The ID of the gig open in an address's hash, or null if none is. */
export function parseGig(hash: string): number | null {
  const id = hash.match(/^#\/week\/[\d-]+\/gig\/(\d+)$/)?.[1];
  return id ? Number(id) : null;
}

/** Whether an address's hash has the list of pending gigs open. */
export function parsePending(hash: string): boolean {
  return /^#\/week\/[\d-]+\/pending$/.test(hash);
}

/** The hash for the pending gigs, open over the week starting on `monday`. */
export function pendingHash(monday: string): string {
  return `${weekHash(monday)}/pending`;
}

/** Whether an address's hash has the form for adding a gig open. */
export function parseAdding(hash: string): boolean {
  return /^#\/week\/[\d-]+\/add$/.test(hash);
}

/** The hash for adding a gig, open over the week starting on `monday`. */
export function addHash(monday: string): string {
  return `${weekHash(monday)}/add`;
}

/** The hash for a gig, open over the week it's in. */
export function gigHash({ id, night }: { id: number; night: string }): string {
  return `${weekHash(mondayOf(night))}/gig/${id}`;
}
