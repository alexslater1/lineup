import { mondayOf } from "./dates.ts";

/** The Monday of the week in an address's hash, or null if it has none. */
export function parseWeek(hash: string): string | null {
  const day = hash.match(/^#\/week\/(\d{4}-\d{2}-\d{2})$/)?.[1];
  if (!day || Number.isNaN(Date.parse(day))) return null;
  return mondayOf(day);
}

/** The hash for the week starting on `monday`. */
export function weekHash(monday: string): string {
  return `#/week/${monday}`;
}
