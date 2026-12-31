// Prints what each venue has listed, and what was left out. Saves nothing. DICE
// agreed to one read a day, which is left for the daily job.
import type { Listings } from "./gig.ts";
import * as ticketmaster from "./sources/ticketmaster.ts";
import { type DiceVenue, type Venue, VENUES } from "./venues.ts";

const apiKey = process.env.TICKETMASTER_API_KEY;
if (!apiKey) throw new Error("TICKETMASTER_API_KEY isn't set");

const venues = VENUES.filter(
  (venue): venue is Exclude<Venue, DiceVenue> => !("diceName" in venue),
);
const results = await Promise.allSettled(
  venues.map((venue) =>
    "readSite" in venue
      ? venue.readSite()
      : ticketmaster.readVenue(venue.ticketmasterIds, apiKey),
  ),
);

let gigCount = 0;
let leftOutCount = 0;
results.forEach((result, i) => {
  console.log(`\n${venues[i].name}`);
  if (result.status === "rejected") {
    console.log(`  Couldn't be read: ${result.reason}`);
    process.exitCode = 1;
    return;
  }
  printListings(result.value);
  gigCount += result.value.gigs.length;
  leftOutCount += result.value.leftOut.length;
});
console.log(`\n${gigCount} gigs, ${leftOutCount} listings left out`);

function printListings({ gigs, leftOut }: Listings): void {
  for (const gig of gigs) {
    const bill = gig.artists.map(({ name }) => name).join(", ");
    const note = gig.status === "scheduled" ? "" : ` (${gig.status})`;
    console.log(`  ${gig.night}  ${bill} [${gig.genre ?? "no genre"}]${note}`);
  }
  for (const { night, title, reason } of leftOut) {
    console.log(`  Left out, ${reason}: ${night ?? "no date"}  ${title}`);
  }
}
