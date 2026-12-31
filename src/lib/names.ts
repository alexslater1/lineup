/**
 * A loose form of a name for matching. It ignores case, accents, punctuation
 * and spaces, so "Echo & The Bunnymen" and "Echo and the Bunnymen" match, and
 * a "The" at the start, which listings often drop.
 */
export function matchKey(name: string): string {
  const folded = name
    .trim()
    .toLowerCase()
    .replace(/^the\s+/, "")
    .replaceAll("&", " and ");
  return folded.normalize("NFKD").replace(/[^\p{L}\p{N}]/gu, "") || folded;
}
