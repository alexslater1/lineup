interface Rule {
  reason: string;
  title: RegExp;
}

// Checked in order against a listing's title. Anything unclear is left to show
// as a gig, so these only match wording that couldn't be a band's name.
const RULES: Rule[] = [
  {
    reason: "moved to another venue",
    title: /\bmoved to (?!(?:a |the )?new date|\d)/i,
  },
  {
    reason: "quiz, jam or open mic",
    title:
      /\b(?:quiz|open (?:mic|decks|amp)|singaround|tune session|emom|jam (?:night|session)|karaoke|bingo)\b/i,
  },
  {
    reason: "club night",
    title:
      /\bclub ?night\b|\b[6-9]0['’]?s\b.*\b(?:night|party|club)\b|\b(?:day|daytime|house|expat|throwback) party\b|\bnew year['’]?s eve\b.*\b(?:party|dj)\b|\ball[- ]nighter\b|\bover[- ]30s\b|\bday fever\b/i,
  },
  {
    reason: "DJ set",
    title: /\bdj set\b|\b(?:extended|vinyl) set\b|\ball night long\b/i,
  },
  {
    reason: "film screening",
    title: /\bfilm (?:in concert|with)\b|\bscreening\b/i,
  },
  {
    reason: "not music",
    title:
      /\b(?:comedy night|podcast|fancast|wrestling|conference|merch market)\b/i,
  },
  {
    reason: "tribute act",
    title: /\bcovers? night\b/i,
  },
  {
    reason: "no artists named",
    title:
      /\bpromotions$|^independent venue week(?: \d{4})?$|^(?:nye|new year['’]?s eve)(?: \d{4})?!?$/i,
  },
];

export const TRIBUTE = /\btributes?\b/i;

/** Why a title is clearly not a gig, or null if it could be one. */
export function whyNotAGig(title: string): string | null {
  return RULES.find((rule) => rule.title.test(title))?.reason ?? null;
}
