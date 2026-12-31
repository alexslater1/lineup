// Prints what each venue has listed, and what was left out. Saves nothing.
import type { Listings } from "./gig.ts";
import { fetchEvents, readEvents } from "./sources/ticketmaster.ts";
import { VENUES } from "./venues.ts";

const apiKey = process.env.TICKETMASTER_API_KEY;
if (!apiKey) throw new Error("TICKETMASTER_API_KEY isn't set");

const results = await Promise.allSettled(
  VENUES.map(async ({ ticketmasterIds }) =>
    readEvents(await fetchEvents(ticketmasterIds, apiKey)),
  ),
);

let gigCount = 0;
let leftOutCount = 0;
results.forEach((result, i) => {
  console.log(`\n${VENUES[i].name}`);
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
  for (const { night, artists, genre, status } of gigs) {
    const bill = artists.map(({ name }) => name).join(", ");
    const note = status === "scheduled" ? "" : ` (${status})`;
    console.log(`  ${night}  ${bill} [${genre ?? "no genre"}]${note}`);
  }
  for (const { night, title, reason } of leftOut) {
    console.log(`  Left out, ${reason}: ${night ?? "no date"}  ${title}`);
  }
}
