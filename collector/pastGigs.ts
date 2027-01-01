import { matchKey } from "../src/lib/names.ts";
import type { Query } from "./store.ts";

/** A gig as Soundcheck saved it, with only the parts the diary uses. */
export interface Bill {
  key: string;
  date: string;
  venue: string;
  city: string;
  title: string | null; // only for a festival
  acts: { name: string }[]; // in the order they played, so headliner last
  foundOn: { url: string } | null; // its page on setlist.fm
}

export interface ImportCounts {
  added: number;
  alreadyThere: number;
  missing: number;
}

/**
 * Adds past gigs to the diary, and never changes one that's there. Needs to run
 * in a transaction: every gig goes in the first time, so any that are missing
 * later were deleted. Those are only counted, unless restoreMissing is set.
 */
export async function importPastGigs(
  query: Query,
  bills: Bill[],
  restoreMissing = false,
): Promise<ImportCounts> {
  const rows = (await query(
    "select source_id from lineup.diary_gigs where source_id like 'soundcheck:%'",
  )) as { source_id: string }[];
  const saved = new Set(rows.map(({ source_id }) => source_id));
  const notSaved = bills.filter((bill) => !saved.has(sourceId(bill)));
  const alreadyThere = bills.length - notSaved.length;
  if (saved.size > 0 && !restoreMissing) {
    return { added: 0, alreadyThere, missing: notSaved.length };
  }

  for (const bill of notSaved) {
    await query("select lineup.save_diary_gig($1::text::jsonb)", [
      JSON.stringify({
        sourceId: sourceId(bill),
        night: bill.date,
        venue: bill.venue,
        city: bill.city,
        title: bill.title,
        setlistUrl: bill.foundOn?.url ?? null,
        artists: bill.acts.toReversed().map(({ name }) => ({
          name,
          matchName: matchKey(name),
        })),
      }),
    ]);
  }
  return { added: notSaved.length, alreadyThere, missing: 0 };
}

function sourceId({ key }: Bill): string {
  return `soundcheck:${key}`;
}

/** The dates in the first column of a CSV file. */
export function csvDates(csv: string): string[] {
  return Array.from(
    csv.matchAll(/^(\d{4}-\d{2}-\d{2}),/gm),
    ([, date]) => date,
  );
}

/** How many dates are in one list and not the other, counting repeats. */
export function countDifferentDates(some: string[], others: string[]): number {
  const unmatched = [...others];
  let different = 0;
  for (const date of some) {
    const index = unmatched.indexOf(date);
    if (index === -1) different++;
    else unmatched.splice(index, 1);
  }
  return different + unmatched.length;
}
