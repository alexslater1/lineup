/** The calendar with nothing open. A plain # would scroll to the top. */
export const CALENDAR_HASH = "#/";

/** The ID of the gig open in an address's hash, or null if none is. */
export function parseGig(hash: string): number | null {
  const id = hash.match(/^#\/gig\/(\d+)$/)?.[1];
  return id ? Number(id) : null;
}

/** The hash for a gig, open over the calendar. */
export function gigHash(id: number): string {
  return `#/gig/${id}`;
}

/** Whether an address's hash is for the diary, or something open over it. */
export function isDiary(hash: string): boolean {
  return /^#\/diary(\/|$)/.test(hash);
}

/** The ID of the past gig being edited in an address's hash, or null. */
export function parsePastGig(hash: string): number | null {
  const id = hash.match(/^#\/diary\/gig\/(\d+)$/)?.[1];
  return id ? Number(id) : null;
}

/** The hash for editing a past gig, open over the diary. */
export function pastGigHash(id: number): string {
  return `#/diary/gig/${id}`;
}
