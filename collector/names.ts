/**
 * A loose form of a name for matching. It ignores case, accents, punctuation
 * and spaces, so "Echo & The Bunnymen" and "Echo and the Bunnymen" match.
 */
export function matchKey(name: string): string {
  const folded = name.toLowerCase().replaceAll("&", " and ");
  return folded.normalize("NFKD").replace(/[^\p{L}\p{N}]/gu, "") || folded;
}
