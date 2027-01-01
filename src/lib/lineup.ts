import { matchKey } from "./names.ts";

/** An artist already saved, with the key that other spellings share. */
export interface KnownArtist {
  name: string;
  key: string;
}

/** A line in the form's list of artists. */
export interface LineupRow {
  id: number; // only tells the lines apart while the form is open
  name: string;
  seen: boolean;
}

const MOST_SUGGESTIONS = 8;

export function knownArtists(names: string[]): KnownArtist[] {
  return names.map((name) => ({ name, key: matchKey(name) }));
}

/** Artists whose name contains what's been typed, those starting with it first. */
export function artistSuggestions(
  known: KnownArtist[],
  typed: string,
): string[] {
  if (!typed.trim()) return [];
  const key = matchKey(typed);
  const matches = known.filter((artist) => artist.key.includes(key));
  const [starting, others] = [true, false].map((starts) =>
    matches.filter((artist) => artist.key.startsWith(key) === starts),
  );
  return [...starting, ...others]
    .slice(0, MOST_SUGGESTIONS)
    .map(({ name }) => name);
}

/** Whether saving this name would add an artist. */
export function isNewArtist(known: KnownArtist[], name: string): boolean {
  if (!name.trim()) return false;
  const key = matchKey(name);
  return !known.some((artist) => artist.key === key);
}

/** The names in some text, one to a line. */
export function namesInLines(text: string): string[] {
  return text
    .split("\n")
    .map((name) => name.trim())
    .filter(Boolean);
}

/** The rows with one of them swapped with the row above or below it. */
export function moveRow(
  rows: LineupRow[],
  index: number,
  by: -1 | 1,
): LineupRow[] {
  const moved = [...rows];
  [moved[index], moved[index + by]] = [moved[index + by], moved[index]];
  return moved;
}
